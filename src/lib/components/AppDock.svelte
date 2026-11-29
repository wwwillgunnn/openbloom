<script lang="ts">
  import Dock from '$lib/components/svelte-bits/Dock.svelte'
  import House from '@lucide/svelte/icons/house'
  import Rose from '@lucide/svelte/icons/rose'
  import Paintbrush from '@lucide/svelte/icons/paintbrush'

  type Props = {
    onGoHome?: () => void
    onGoGarden?: () => void
    onGoDesigner?: () => void
  }

  let { onGoHome, onGoGarden, onGoDesigner }: Props = $props()

  const noop = () => {}

  const itemClass = 'bg-transparent! border-white/15! text-white hover:bg-white/15!'

</script>

<!-- the strip itself ignores the pointer so it never blocks the 3D view behind it; only the dock is clickable -->
<div class="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center">
  <div class="pointer-events-auto">
    <Dock
      items={[
        { label: 'Welcome', icon: homeIcon, onClick: onGoHome ?? noop, class: itemClass },
        { label: 'Garden', icon: gardenIcon, onClick: onGoGarden ?? noop, class: itemClass },
        { label: 'Designer', icon: designerIcon, onClick: onGoDesigner ?? noop, class: itemClass },
      ]}
    />
  </div>
</div>

{#snippet homeIcon()}
  <House />
{/snippet}

{#snippet gardenIcon()}
  <Rose />
{/snippet}

{#snippet designerIcon()}
  <Paintbrush />
{/snippet}