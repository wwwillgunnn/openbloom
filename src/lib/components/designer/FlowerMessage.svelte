<script lang="ts">
  import { fly } from 'svelte/transition'

  type Props = {
    /** current stage hue (0–360), so the note matches the background */
    hue: number
    message: string
  }

  let { hue, message }: Props = $props()

  const text = $derived(message.trim())
</script>

{#if text}
  <div class="pointer-events-none absolute inset-x-0 bottom-24 z-10 flex justify-center px-4">
    <p
      transition:fly={{ y: 10, duration: 220 }}
      class="font-display m-0 max-w-[320px] break-words rounded-2xl border px-5 py-3 text-center text-[22px] italic leading-snug backdrop-blur-sm"
      style={`border-color: hsl(${hue} 70% 50% / 0.25); background: hsl(${hue} 90% 99% / 0.6); color: hsl(${hue} 45% 24%); box-shadow: 0 14px 34px -16px hsl(${hue} 70% 40% / 0.45);`}
    >
      {text}
    </p>
  </div>
{/if}