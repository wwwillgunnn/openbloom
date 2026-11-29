<script lang="ts">
  import { fade } from 'svelte/transition'
  import Flower2 from '@lucide/svelte/icons/flower-2'

  type Props = {
    visible: boolean
    label?: string
  }

  let { visible, label = 'Loading…' }: Props = $props()
</script>

{#if visible}
  <div
    transition:fade={{ duration: 250 }}
    class="fixed inset-0 z-50 grid place-content-center justify-items-center gap-5 bg-white"
    role="status"
    aria-live="polite"
  >
    <div class="relative grid size-16 place-items-center">
      <span class="absolute inset-0 animate-ping rounded-full bg-accent/20 motion-reduce:animate-none"></span>
      <span class="relative grid size-16 place-items-center rounded-full bg-accent-soft text-accent">
        <Flower2 size={28} class="animate-[spin_4s_linear_infinite] motion-reduce:animate-none" />
      </span>
    </div>

    <div class="text-center">
      <p class="m-0 text-[12px] font-bold uppercase tracking-[0.2em] text-ink-soft">openbloom</p>
      <p class="mb-0 mt-1 text-sm text-ink-soft">{label}</p>
    </div>
  </div>
{/if}