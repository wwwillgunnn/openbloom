<script lang="ts">
  import AppDock from '$lib/components/AppDock.svelte'
  import CameraPreview from '$lib/components/designer/CameraPreview.svelte'
  import FlowerPreview from '$lib/components/designer/FlowerPreview.svelte'
  import FlowerControls from '$lib/components/designer/FlowerControls.svelte'
  import GestureTips from '$lib/components/designer/GestureTips.svelte'
  import FlowerMessage from '$lib/components/designer/FlowerMessage.svelte'
  import type { HandSignals } from '$lib/hand/signals'
  import type { FlowerKind } from '$lib/flowers'

  type Props = {
    onGoHome: () => void
    onGoGarden: () => void
    onPlantFlower: (bloom: { hue: number; scale: number; message?: string }) => void
  }

  let { onGoHome, onGoGarden, onPlantFlower }: Props = $props()

  let flowerType = $state<FlowerKind>('lily')
  let petalHue = $state(352)
  let bloomScale = $state(1)
  let stemHeight = $state(172)
  let openness = $state(0.7)
  let message = $state('')
  let handDriven = $state(true)

  const handleSignals = (signals: HandSignals | null) => {
    if (!handDriven || !signals) return
    if (signals.spread >= 0) bloomScale = 0.78 + signals.spread * 0.5
    openness = signals.openness
  }

  const plantCurrentFlower = () =>
    onPlantFlower({ hue: petalHue, scale: bloomScale, message: message.trim() || undefined })
</script>

<section
  class="greenhouse page-backdrop relative flex min-h-svh w-full flex-col overflow-hidden"
  aria-labelledby="designer-title"
>
  <h1 id="designer-title" class="sr-only">Flower designer</h1>

  <div class="relative flex flex-1 flex-col gap-4 pb-24 lg:block lg:min-h-[640px] lg:pb-0">
    <!-- floating menu: camera on top, controls underneath -->
    <div class="z-10 mx-auto flex w-full max-w-sm flex-col gap-3 lg:absolute lg:left-4 lg:top-4 lg:mx-0 lg:w-64 lg:max-w-none">
      <CameraPreview onSignals={handleSignals} />
      <FlowerControls
        bind:flowerType
        bind:petalHue
        bind:bloomScale
        bind:stemHeight
        bind:message
        onPlantFlower={plantCurrentFlower}
      />
    </div>

    <!-- the 3D view takes the whole stage -->
    <div class="relative h-[460px] lg:absolute lg:inset-0 lg:h-auto">
      <FlowerPreview
        {flowerType}
        {petalHue}
        {bloomScale}
        {stemHeight}
        {openness}
      >
        {#snippet children(hue)}
          <FlowerMessage {hue} {message} />
          <GestureTips {hue} />
        {/snippet}
      </FlowerPreview>
    </div>

    <!-- dock floats inside the stage -->
    <AppDock onGoHome={onGoHome} onGoGarden={onGoGarden} />
  </div>
</section>