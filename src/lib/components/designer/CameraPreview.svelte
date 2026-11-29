<script lang="ts">
  import { onMount } from 'svelte'
  import { DrawingUtils, FilesetResolver, HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
  import Camera from '@lucide/svelte/icons/camera'
  import CameraOff from '@lucide/svelte/icons/camera-off'
  import { computeSignals, type HandSignals } from '$lib/hand/signals'

  type CameraState = 'idle' | 'asking' | 'live' | 'blocked' | 'unavailable'

  type Props = {
    class?: string
    onSignals?: (signals: HandSignals | null) => void
  }

  let { class: className = '', onSignals }: Props = $props()

  let videoElement: HTMLVideoElement | undefined
  let overlay: HTMLCanvasElement | undefined
  let cameraStream: MediaStream | null = $state(null)
  let cameraState: CameraState = $state('idle')
  let modelReady = $state(false)
  let hud = $state({ hands: 0, spread: 0, openness: 0 })

  let landmarker: HandLandmarker | null = null
  let raf = 0
  let lastVideoTime = -1
  const smooth = { spread: 0.5, openness: 0.5 }

  const MODEL_URL =
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
  // MediaPipe runs on the main thread, the same one that renders the 3D flower.
  // Detecting ~20 times a second instead of on every video frame leaves it room to breathe.
  const DETECT_INTERVAL = 50 // ms
  let lastDetect = 0
  let lastHud = 0
  let utils: DrawingUtils | null = null
  let modelLoading = false
  let destroyed = false

  const stopCamera = () => {
    cameraStream?.getTracks().forEach((track) => track.stop())
    cameraStream = null
    if (videoElement) videoElement.srcObject = null
    cameraState = 'idle'
  }

  const startCamera = async () => {
    if (cameraState === 'live') return
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraState = 'unavailable'
      return
    }
    cameraState = 'asking'
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 },
        audio: false,
      })
      if (videoElement) {
        videoElement.srcObject = cameraStream
        await videoElement.play()
        cameraState = 'live'
        ensureModel()
      }
    } catch {
      cameraState = 'blocked'
    }
  }

  // Load the model only once the camera is live (pointless if access is denied), and a beat later,
  // so the camera starting up and the model compiling don't stall the 3D view at the same moment.
  const ensureModel = () => {
    if (landmarker || modelLoading) return
    modelLoading = true
    setTimeout(() => {
      if (destroyed) return
      loadModel()
        .catch(() => (modelReady = false))
        .finally(() => (modelLoading = false))
    }, 300)
  }

  const loadModel = async () => {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm',
    )
    landmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: MODEL_URL,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
    })
    if (destroyed) {
      landmarker.close()
      landmarker = null
      return
    }
    modelReady = true
  }

  const draw = (result: HandLandmarkerResult) => {
    if (!overlay || !videoElement) return
    if (overlay.width !== videoElement.videoWidth) {
      overlay.width = videoElement.videoWidth
      overlay.height = videoElement.videoHeight
    }
    const ctx = overlay.getContext('2d')!
    ctx.clearRect(0, 0, overlay.width, overlay.height)
    utils ??= new DrawingUtils(ctx) // created once instead of every frame

    for (const hand of result.landmarks) {
      utils.drawConnectors(hand, HandLandmarker.HAND_CONNECTIONS, { color: 'rgba(255,255,255,0.85)', lineWidth: 2 })
      utils.drawLandmarks(hand, { color: '#e5383b', fillColor: '#e5383b', radius: 3 })
    }

    if (result.landmarks.length > 1) {
      const [a, b] = result.landmarks
      ctx.strokeStyle = '#ffffff'
      ctx.setLineDash([8, 8])
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(a[9].x * overlay.width, a[9].y * overlay.height)
      ctx.lineTo(b[9].x * overlay.width, b[9].y * overlay.height)
      ctx.stroke()
      ctx.setLineDash([])
    }
  }

  const tick = () => {
    raf = requestAnimationFrame(tick)
    if (!landmarker || !videoElement || cameraState !== 'live') return
    if (videoElement.currentTime === lastVideoTime) return
    const now = performance.now()
    if (now - lastDetect < DETECT_INTERVAL) return
    lastDetect = now
    lastVideoTime = videoElement.currentTime

    const result = landmarker.detectForVideo(videoElement, now)
    draw(result)

    const raw = computeSignals(result)
    if (!raw) {
      hud.hands = 0
      onSignals?.(null)
      return
    }

    // one-pole low-pass filter: removes jitter, keeps it responsive
    smooth.openness += (raw.openness - smooth.openness) * 0.3
    if (raw.spread >= 0) smooth.spread += (raw.spread - smooth.spread) * 0.3

    // the little HUD only needs ~10 updates a second
    if (now - lastHud > 100) {
      lastHud = now
      hud = { hands: raw.hands, spread: smooth.spread, openness: smooth.openness }
    }
    onSignals?.({ hands: raw.hands, spread: raw.spread >= 0 ? smooth.spread : -1, openness: smooth.openness })
  }

  const cameraMessage = () => {
    if (cameraState === 'asking') return 'Opening camera…'
    if (cameraState === 'blocked') return 'Camera is blocked'
    if (cameraState === 'unavailable') return 'No camera found'
    return 'Control with your hands'
  }

  const cameraHint = () => {
    if (cameraState === 'blocked') return 'Allow camera access in your browser, then try again.'
    if (cameraState === 'unavailable') return 'You can still use the sliders below.'
    return 'Turn on your camera to shape the flower with gestures.'
  }

  onMount(() => {
    raf = requestAnimationFrame(tick)
    // let the 3D view draw its first frames before the camera starts up
    const startTimer = setTimeout(startCamera, 400)
    // warm the HTTP cache for the model file: network only, so it doesn't block the main thread
    fetch(MODEL_URL).catch(() => {})
    return () => {
      destroyed = true
      clearTimeout(startTimer)
      cancelAnimationFrame(raf)
      landmarker?.close()
      stopCamera()
    }
  })
</script>

<section
  class={`relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_16px_40px_-16px_rgba(120,20,30,0.35)] ${className}`}
  aria-label="Camera preview"
>
  <video bind:this={videoElement} autoplay muted playsinline disablepictureinpicture class="block h-full w-full object-cover -scale-x-100"></video>
  <canvas bind:this={overlay} class="pointer-events-none absolute inset-0 h-full w-full object-cover -scale-x-100"></canvas>

  {#if cameraState === 'live'}
    <div class="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-ink backdrop-blur">
      <span class="size-1.5 animate-pulse rounded-full bg-accent"></span>
      {modelReady ? (hud.hands > 0 ? `${hud.hands} hand${hud.hands > 1 ? 's' : ''}` : 'Show hands') : 'Loading…'}
    </div>

    <div class="absolute inset-x-2 bottom-2 grid gap-1.5 rounded-xl bg-white/85 p-2 font-mono text-[9px] uppercase tracking-wider text-ink backdrop-blur">
      {#each [['spread', hud.spread], ['open', hud.openness]] as [label, value]}
        <div class="flex items-center gap-2">
          <span class="w-9 shrink-0 opacity-70">{label}</span>
          <div class="h-1 flex-1 rounded-full bg-ink/10">
            <div class="h-full rounded-full bg-accent transition-[width] duration-100" style={`width: ${Number(value) * 100}%`}></div>
          </div>
        </div>
      {/each}
    </div>
  {/if}

  {#if cameraState !== 'live'}
    <div class="camera-state-bg absolute inset-0 grid place-content-center justify-items-center gap-1.5 p-3 text-center text-ink">
      <span class="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
        {#if cameraState === 'blocked' || cameraState === 'unavailable'}
          <CameraOff size={18} />
        {:else}
          <Camera size={18} />
        {/if}
      </span>
      <p class="m-0 text-[13px] font-semibold leading-tight">{cameraMessage()}</p>
      <p class="m-0 hidden text-[11px] leading-snug text-ink-soft sm:block">{cameraHint()}</p>
      {#if cameraState !== 'asking' && cameraState !== 'unavailable'}
        <button
          type="button"
          onclick={startCamera}
          class="mt-1 rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(229,56,59,0.7)] transition hover:-translate-y-0.5 active:scale-95"
        >
          {cameraState === 'blocked' ? 'Try again' : 'Enable camera'}
        </button>
      {/if}
    </div>
  {/if}
</section>