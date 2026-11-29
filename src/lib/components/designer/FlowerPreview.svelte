<script lang="ts">
  import { onMount } from 'svelte'
  import * as THREE from 'three'
  import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
  import type { Snippet } from 'svelte'
  import type { FlowerKind } from '$lib/flowers'

  type Props = {
    petalHue: number
    bloomScale: number
    stemHeight: number
    openness: number
    flowerType?: FlowerKind
    class?: string
    /** overlay content; receives the eased stage hue so it can match the background */
    children?: Snippet<[number]>
  }

  let {
    petalHue,
    bloomScale,
    stemHeight,
    openness,
    flowerType = 'lily',
    class: className = '',
    children,
  }: Props = $props()

  let host: HTMLDivElement

  // the hue the stage is currently showing; it eases toward petalHue so colour changes glide
  let stageHue = $state(352)
  const stageBg = $derived(
    [
      `radial-gradient(ellipse at 50% 72%, hsl(${stageHue} 85% 60% / 0.16), transparent 38%)`,
      `radial-gradient(ellipse at 50% 38%, hsl(${stageHue} 90% 72% / 0.12), transparent 52%)`,
      `linear-gradient(180deg, #ffffff 0%, hsl(${stageHue} 100% 98.5%) 58%, hsl(${stageHue} 85% 94.5%) 100%)`,
    ].join(', '),
  )

  // ---------- flower shapes ----------
  type RingCfg = {
    n: number // petals in the ring
    len: number
    w: number
    cup: number
    curl: number // negative = tips curl inward
    tilt: [number, number] // petal angle from vertical when closed → open
    yaw: number
    lift: number
    light: number // petal lightness
    ruffle?: number
  }

  type Shape = {
    rings: RingCfg[]
    core: { r: number; sy: number; y: number; color: number; emissive: number; rough: number }
    stamens: number
    size: number // overall bloom size multiplier
    facing: number // how far the bloom tips toward the camera
  }

  const SHAPES: Record<FlowerKind, Shape> = {
    lily: {
      rings: [
        { n: 8, len: 1.25, w: 0.72, cup: 0.18, curl: 0.5, tilt: [0.55, 1.35], yaw: 0, lift: 0, light: 0.5 },
        { n: 8, len: 1.05, w: 0.64, cup: 0.2, curl: 0.35, tilt: [0.35, 1.05], yaw: Math.PI / 8, lift: 0.03, light: 0.56 },
        { n: 6, len: 0.78, w: 0.5, cup: 0.22, curl: 0.2, tilt: [0.15, 0.7], yaw: 0.3, lift: 0.07, light: 0.64 },
      ],
      core: { r: 0.17, sy: 0.7, y: 0.06, color: 0xe8a93a, emissive: 0x8a4a00, rough: 0.6 },
      stamens: 28,
      size: 1,
      facing: 0.55,
    },
    rose: {
      rings: [
        { n: 5, len: 1.0, w: 0.85, cup: 0.35, curl: 0.45, tilt: [0.5, 1.0], yaw: 0, lift: 0, light: 0.44 },
        { n: 6, len: 0.92, w: 0.8, cup: 0.35, curl: 0.3, tilt: [0.38, 0.82], yaw: 0.5, lift: 0.02, light: 0.49 },
        { n: 6, len: 0.78, w: 0.7, cup: 0.4, curl: 0.2, tilt: [0.25, 0.6], yaw: 0.2, lift: 0.04, light: 0.54 },
        { n: 5, len: 0.6, w: 0.6, cup: 0.42, curl: 0.1, tilt: [0.15, 0.42], yaw: 0.9, lift: 0.06, light: 0.6 },
        { n: 4, len: 0.42, w: 0.5, cup: 0.45, curl: 0.05, tilt: [0.05, 0.25], yaw: 0.4, lift: 0.08, light: 0.66 },
      ],
      core: { r: 0.08, sy: 1, y: 0.1, color: 0x8a1c2b, emissive: 0x000000, rough: 0.8 },
      stamens: 0,
      size: 1.2,
      facing: 0.5,
    },
    daisy: {
      rings: [
        { n: 18, len: 1.15, w: 0.22, cup: 0.02, curl: 0.12, tilt: [1.15, 1.5], yaw: 0, lift: 0, light: 0.72, ruffle: 0.02 },
        { n: 18, len: 1.02, w: 0.22, cup: 0.02, curl: 0.1, tilt: [1.1, 1.45], yaw: Math.PI / 18, lift: 0.02, light: 0.66, ruffle: 0.02 },
      ],
      core: { r: 0.3, sy: 0.45, y: 0.05, color: 0xf2b705, emissive: 0x6a4a00, rough: 0.8 },
      stamens: 0,
      size: 1,
      facing: 0.85,
    },
    tulip: {
      rings: [
        { n: 3, len: 1.35, w: 0.95, cup: 0.5, curl: -0.12, tilt: [0.1, 0.38], yaw: 0, lift: 0, light: 0.48 },
        { n: 3, len: 1.3, w: 0.95, cup: 0.5, curl: -0.05, tilt: [0.08, 0.34], yaw: Math.PI / 3, lift: 0.02, light: 0.53 },
      ],
      core: { r: 0.1, sy: 1, y: 0.1, color: 0x3a2a14, emissive: 0x000000, rough: 0.8 },
      stamens: 6,
      size: 1.02,
      facing: 0.25,
    },
    sunflower: {
      rings: [
        { n: 20, len: 1.05, w: 0.3, cup: 0.04, curl: 0.25, tilt: [1.0, 1.4], yaw: 0, lift: 0, light: 0.52 },
        { n: 20, len: 0.92, w: 0.28, cup: 0.04, curl: 0.2, tilt: [0.95, 1.35], yaw: Math.PI / 20, lift: 0.02, light: 0.6 },
      ],
      core: { r: 0.46, sy: 0.4, y: 0.05, color: 0x4a2c14, emissive: 0x1a0c02, rough: 0.95 },
      stamens: 0,
      size: 1.05,
      facing: 1.15,
    },
  }

  // ---------- helpers ----------
  const smoothstep = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }

  /** A curved, cupped, slightly ruffled petal/leaf blade. Local +Y = base→tip. */
  const bladeGeometry = (length: number, width: number, cup: number, curl: number, ruffle: number) => {
    const geo = new THREE.PlaneGeometry(1, 1, 16, 26)
    const pos = geo.attributes.position as THREE.BufferAttribute
    const colors: number[] = []

    for (let i = 0; i < pos.count; i++) {
      const s = (pos.getX(i) + 0.5) * 2 - 1 // -1..1 across
      const v = pos.getY(i) + 0.5 // 0..1 base→tip
      const profile = (0.12 + 0.88 * smoothstep(0, 0.3, v)) * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.8)), 0.55)

      const x = s * 0.5 * width * profile
      const y = v * length
      const z =
        -cup * s * s * profile * Math.min(1, v * 2) + // cupped toward the flower centre
        curl * v * v * length * 0.5 + // tip recurves outward
        ruffle * Math.sin(s * 5 + v * 9) * v * v * Math.abs(s) // wavy edge

      pos.setXYZ(i, x, y, z)
      const shade = 0.55 + 0.45 * Math.pow(v, 0.6) + 0.1 * s * s * v
      colors.push(shade, shade, shade)
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }

  const veinTexture = (leaf = false) => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 512
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 256, 512)
    g.lineCap = 'round'
    if (leaf) {
      g.strokeStyle = 'rgba(0,0,0,0.28)'
      g.lineWidth = 3
      g.beginPath(); g.moveTo(128, 512); g.lineTo(128, 10); g.stroke()
      g.lineWidth = 1.4
      for (let y = 470; y > 60; y -= 38) {
        for (const d of [-1, 1]) {
          g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(128 + d * 50, y - 30, 128 + d * 100, y - 80); g.stroke()
        }
      }
    } else {
      for (let i = -11; i <= 11; i++) {
        g.strokeStyle = `rgba(0,0,0,${i % 3 === 0 ? 0.2 : 0.1})`
        g.lineWidth = i % 3 === 0 ? 1.6 : 1
        g.beginPath()
        g.moveTo(128 + i * 1.4, 512)
        g.bezierCurveTo(128 + i * 6, 350, 128 + i * 11, 170, 128 + i * 13, 14)
        g.stroke()
      }
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return tex
  }

  const radialTexture = (inner: string, outer: string) => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, inner)
    grad.addColorStop(1, outer)
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }

  onMount(() => {
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    host.appendChild(renderer.domElement)
    renderer.domElement.className = 'absolute inset-0 h-full w-full'

    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.55

    // ---------- lights ----------
    scene.add(new THREE.HemisphereLight(0xffffff, 0xf3d9d9, 0.8))
    const key = new THREE.DirectionalLight(0xfff0d8, 2.4)
    key.position.set(3, 5, 4)
    scene.add(key)
    const rim = new THREE.DirectionalLight(0xff8fb8, 2.2)
    rim.position.set(-4, 3, -3)
    scene.add(rim)
    const innerLight = new THREE.PointLight(0xffc27a, 6, 3.5, 2)

    // ---------- flower ----------
    const flower = new THREE.Group()
    scene.add(flower)

    const bloom = new THREE.Group()
    flower.add(bloom)
    bloom.add(innerLight)
    innerLight.position.set(0, 0.5, 0)

    // everything that changes with the flower type lives in here and gets rebuilt
    const parts = new THREE.Group()
    bloom.add(parts)

    const petalMap = veinTexture()

    type Ring = RingCfg & {
      geo: THREE.BufferGeometry
      mat: THREE.MeshPhysicalMaterial
      pivots: THREE.Object3D[]
      jitter: number[]
    }
    let rings: Ring[] = []
    let coreMesh: THREE.Mesh | null = null
    let shape: Shape = SHAPES.lily
    let appliedKind: FlowerKind | null = null
    let appliedHue = -1

    const filamentGeo = new THREE.CylinderGeometry(0.008, 0.012, 1, 6)
    filamentGeo.translate(0, 0.5, 0)
    const antherGeo = new THREE.SphereGeometry(0.03, 8, 6)
    const filamentMat = new THREE.MeshStandardMaterial({ color: 0xf4e3a1, roughness: 0.5 })
    const antherMat = new THREE.MeshStandardMaterial({ color: 0xffb02e, emissive: 0xff8a00, emissiveIntensity: 0.8 })

    const clearParts = () => {
      for (const r of rings) {
        r.geo.dispose()
        r.mat.dispose()
      }
      rings = []
      if (coreMesh) {
        coreMesh.geometry.dispose()
        ;(coreMesh.material as THREE.Material).dispose()
        coreMesh = null
      }
      parts.clear()
    }

    const buildFlower = (kind: FlowerKind) => {
      clearParts()
      shape = SHAPES[kind]

      rings = shape.rings.map((r) => ({
        ...r,
        geo: bladeGeometry(r.len, r.w, r.cup, r.curl, r.ruffle ?? 0.05),
        mat: new THREE.MeshPhysicalMaterial({
          map: petalMap,
          bumpMap: petalMap,
          bumpScale: 1.2,
          vertexColors: true,
          side: THREE.DoubleSide,
          roughness: 0.48,
          sheen: 1,
          sheenRoughness: 0.35,
          clearcoat: 0.15,
        }),
        pivots: [],
        jitter: [],
      }))

      for (const ring of rings) {
        for (let i = 0; i < ring.n; i++) {
          const yawPivot = new THREE.Group()
          yawPivot.rotation.y = (i / ring.n) * Math.PI * 2 + ring.yaw
          const tiltPivot = new THREE.Group()
          tiltPivot.position.y = ring.lift
          tiltPivot.add(new THREE.Mesh(ring.geo, ring.mat))
          yawPivot.add(tiltPivot)
          parts.add(yawPivot)
          ring.pivots.push(tiltPivot)
          ring.jitter.push((Math.sin(i * 12.9898 + ring.n) * 43758.5453) % 1)
        }
      }

      // centre disc / core
      const c = shape.core
      coreMesh = new THREE.Mesh(
        new THREE.SphereGeometry(c.r, 24, 16),
        new THREE.MeshStandardMaterial({
          color: c.color,
          roughness: c.rough,
          emissive: c.emissive,
          emissiveIntensity: 0.4,
        }),
      )
      coreMesh.position.y = c.y
      coreMesh.scale.y = c.sy
      parts.add(coreMesh)

      // stamens
      for (let i = 0; i < shape.stamens; i++) {
        const a = i * 2.399963 // golden angle
        const lean = 0.25 + (i % 5) * 0.1
        const h = 0.35 + (i % 4) * 0.09
        const stamen = new THREE.Group()
        stamen.rotation.set(0, a, lean)
        const f = new THREE.Mesh(filamentGeo, filamentMat)
        f.scale.y = h
        const t = new THREE.Mesh(antherGeo, antherMat)
        t.position.y = h
        stamen.add(f, t)
        stamen.position.y = 0.08
        parts.add(stamen)
      }

      appliedKind = kind
      appliedHue = -1 // force a recolour of the new petals
    }

    // stem + leaves
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f7a4a, roughness: 0.55 })
    const stem = new THREE.Mesh(new THREE.BufferGeometry(), stemMat)
    flower.add(stem)

    const leafGeo = bladeGeometry(1.25, 0.55, 0.12, 0.35, 0.02)
    const leafMat = new THREE.MeshPhysicalMaterial({
      color: 0x4c9a5a,
      map: veinTexture(true),
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.5,
      sheen: 0.6,
    })
    const leaves = [1, -1].map((d) => {
      const m = new THREE.Mesh(leafGeo, leafMat)
      m.userData.dir = d
      flower.add(m)
      return m
    })

    let appliedStem = -1
    const rebuildStem = (len: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.1, len * 0.33, 0.04),
        new THREE.Vector3(-0.07, len * 0.66, -0.03),
        new THREE.Vector3(0, len, 0),
      ])
      stem.geometry.dispose()
      stem.geometry = new THREE.TubeGeometry(curve, 48, 0.055, 10)
      bloom.position.copy(curve.getPoint(1))
      leaves.forEach((leaf, i) => {
        const p = curve.getPoint(i === 0 ? 0.28 : 0.5)
        leaf.position.copy(p)
        leaf.rotation.set(0.2, 0, -1.05 * leaf.userData.dir)
      })
      appliedStem = len
    }

    // ground: a soft red-tinted shadow instead of a grey blob
    const groundMat = new THREE.MeshBasicMaterial({
      map: radialTexture('rgba(255,255,255,0.5)', 'rgba(255,255,255,0)'),
      transparent: true,
      depthWrite: false,
    })
    const ground = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), groundMat)
    ground.rotation.x = -Math.PI / 2
    ground.position.y = 0.01
    scene.add(ground)

    // soft tinted halo behind the bloom (normal blending, so it shows on white)
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: radialTexture('rgba(255,255,255,0.55)', 'rgba(255,255,255,0)'),
        depthWrite: false,
        transparent: true,
        opacity: 0.6,
      }),
    )
    bloom.add(glow)
    glow.position.y = 0.3
    glow.scale.setScalar(4.5)

    // drifting pollen specks
    const COUNT = 90
    const base = new Float32Array(COUNT * 3)
    const live = new Float32Array(COUNT * 3)
    for (let i = 0; i < COUNT; i++) {
      base[i * 3] = (Math.random() - 0.5) * 5
      base[i * 3 + 1] = Math.random() * 4.5
      base[i * 3 + 2] = (Math.random() - 0.5) * 3
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(live, 3))
    const pMat = new THREE.PointsMaterial({
      size: 0.07,
      map: radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      color: 0xe5383b,
    })
    scene.add(new THREE.Points(pGeo, pMat))

    // ---------- state ----------
    const cur = { bloom: bloomScale, open: openness, stem: stemHeight / 60, size: 1, facing: 0.55 }
    let pointerYaw = 0
    let targetYaw = 0
    let hueCur = petalHue
    stageHue = petalHue

    const applyHue = (hue: number) => {
      const h = hue / 360
      rings.forEach((r) => {
        r.mat.color.setHSL(h, 0.8, r.light)
        r.mat.sheenColor.setHSL(h, 0.9, 0.8)
      })
      rim.color.setHSL(h, 0.9, 0.65)
      glow.material.color.setHSL(h, 0.9, 0.72)
      pMat.color.setHSL(h, 0.85, 0.5)
      groundMat.color.setHSL(h, 0.7, 0.4)
      appliedHue = hue
    }

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()

    const onPointer = (e: PointerEvent) => {
      const r = host.getBoundingClientRect()
      targetYaw = ((e.clientX - r.left) / r.width - 0.5) * 1.1
    }
    host.addEventListener('pointermove', onPointer)

    // ---------- loop ----------
    const clock = new THREE.Clock()
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const t = clock.getElapsedTime()

      if (flowerType !== appliedKind) buildFlower(flowerType)

      cur.bloom += (bloomScale - cur.bloom) * 0.12
      cur.open += (openness - cur.open) * 0.1
      cur.stem += (stemHeight / 60 - cur.stem) * 0.12
      cur.size += (shape.size - cur.size) * 0.12
      cur.facing += (shape.facing - cur.facing) * 0.1

      const dh = ((petalHue - hueCur + 540) % 360) - 180
      hueCur = Math.abs(dh) > 0.05 ? (hueCur + dh * 0.14 + 360) % 360 : petalHue
      if (hueCur !== appliedHue) {
        applyHue(hueCur)
        stageHue = hueCur
      }
      if (Math.abs(cur.stem - appliedStem) > 0.002) rebuildStem(cur.stem)

      for (const ring of rings) {
        const tilt = ring.tilt[0] + (ring.tilt[1] - ring.tilt[0]) * cur.open
        ring.pivots.forEach((p, i) => {
          p.rotation.x = tilt + ring.jitter[i] * 0.08 + Math.sin(t * 1.3 + i) * 0.015
          p.scale.setScalar(0.85 + 0.3 * cur.open)
        })
      }

      bloom.scale.setScalar(cur.bloom * cur.size)
      bloom.rotation.x = cur.facing + Math.sin(t * 0.9) * 0.03
      innerLight.intensity = 5 + cur.open * 3

      pointerYaw += (targetYaw - pointerYaw) * 0.05
      flower.rotation.y = pointerYaw + Math.sin(t * 0.25) * 0.15
      flower.rotation.z = Math.sin(t * 0.7) * 0.02

      const arr = pGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < COUNT; i++) {
        live[i * 3] = base[i * 3] + Math.sin(t * 0.4 + i) * 0.25
        live[i * 3 + 1] = (base[i * 3 + 1] + t * 0.12 * (1 + (i % 3))) % 4.5
        live[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.35 + i) * 0.2
      }
      arr.needsUpdate = true

      // pull back as the stem grows so the whole flower stays in frame
      const focus = cur.stem * 0.62
      // on wide screens, centre the flower in the space to the right of the floating menu
      const shift = host.clientWidth >= 1000 ? 0.2 : 0
      camera.position.set(-shift, focus + 0.9, 7 + cur.stem * 0.9)
      camera.lookAt(-shift, focus + 0.25, 0)
      renderer.render(scene, camera)
    }
    frame()

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      host.removeEventListener('pointermove', onPointer)
      clearParts()
      scene.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) {
          mat.forEach((x) => x.dispose())
        } else {
          mat?.dispose()
        }
      })
      filamentGeo.dispose()
      antherGeo.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  })
</script>

<section
  class={`relative h-full w-full overflow-hidden rounded-3xl border border-line shadow-[var(--shadow)] ${className}`}
  style={`background: ${stageBg};`}
  aria-label="Flower preview"
>
  <!-- decoration behind the canvas, tinted by the chosen colour -->
  <div class="pointer-events-none absolute inset-0 select-none" aria-hidden="true">
    <div
      class="absolute -right-24 -top-28 size-[420px] rounded-full blur-3xl"
      style={`background: hsl(${stageHue} 90% 62% / 0.14);`}
    ></div>
    <div
      class="absolute -bottom-32 -left-20 size-[360px] rounded-full blur-3xl"
      style={`background: hsl(${(stageHue + 40) % 360} 90% 65% / 0.12);`}
    ></div>
    <div
      class="absolute inset-0"
      style={`background-image: radial-gradient(hsl(${stageHue} 55% 38% / 0.2) 1px, transparent 1.5px); background-size: 22px 22px; -webkit-mask-image: radial-gradient(ellipse at 50% 45%, #000 15%, transparent 72%); mask-image: radial-gradient(ellipse at 50% 45%, #000 15%, transparent 72%);`}
    ></div>
    <span
      class="font-display absolute inset-x-0 top-[4%] text-center italic leading-none"
      style={`font-size: clamp(120px, 22vw, 320px); color: hsl(${stageHue} 85% 55% / 0.09);`}
    >
      bloom
    </span>
  </div>

  <div bind:this={host} class="absolute inset-0"></div>

  {@render children?.(stageHue)}
</section>