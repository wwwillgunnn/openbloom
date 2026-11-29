<script lang="ts">
  import { onMount } from 'svelte'
  import Button from '$lib/components/ui/Button.svelte'

  type Props = {
    onOpenGarden: () => void
    onOpenDesigner: () => void
  }

  let { onOpenGarden, onOpenDesigner }: Props = $props()

  const frameModules = import.meta.glob('../../../assets/animation/*.png', {
    eager: true,
    query: '?url',
    import: 'default',
  }) as Record<string, string>

  const frames = Object.entries(frameModules)
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([, url]) => url)

  let frameIndex = $state(0)

  onMount(() => {
    for (const frame of frames) {
      const image = new Image()
      image.src = frame
    }

    let previousTime = performance.now()
    const frameDuration = 1000 / 24

    const interval = setInterval(() => {
      const now = performance.now()
      if (now - previousTime >= frameDuration) {
        previousTime = now
        frameIndex = (frameIndex + 1) % frames.length
      }
    }, frameDuration)

    return () => clearInterval(interval)
  })
</script>

<section
  class="relative min-h-svh w-full overflow-hidden"
  aria-labelledby="welcome-title"
>
  <img
    class="absolute inset-0 z-0 h-full w-full object-cover"
    src={frames[frameIndex]}
    alt=""
    aria-hidden="true"
  />
  <div class="absolute bottom-80 left-1/2 z-20 flex flex-wrap items-center justify-center gap-4 -translate-x-1/2">
    <Button
      class="border border-white/90 bg-transparent text-white shadow-none backdrop-blur-sm hover:-translate-y-0.5 hover:bg-white/10 hover:shadow-none"
      onclick={onOpenGarden}
    >
      View Garden
    </Button>
    <Button
      class="border border-white bg-white text-ink shadow-[0_12px_24px_rgba(0,0,0,0.14)] hover:-translate-y-0.5 hover:bg-white/90"
      onclick={onOpenDesigner}
    >
      Make Flower
    </Button>
  </div>
</section>