<script lang="ts">
  import Hand from '@lucide/svelte/icons/hand'
  import HandMetal from '@lucide/svelte/icons/hand-metal'

  type Props = {
    /** current stage hue (0–360), so the pills match the background */
    hue: number
  }

  let { hue }: Props = $props()

  const tips = [
    { icon: HandMetal, label: 'Resize tip', text: 'Spread your hands apart to make the flower bigger' },
    { icon: Hand, label: 'Petals tip', text: 'Open the other hand wider to grow the petals' },
  ]

  // each tip opens and closes on its own
  let open = $state<boolean[]>(tips.map(() => false))
  const toggle = (i: number) => (open[i] = !open[i])
</script>

<ul
  class="pointer-events-none absolute bottom-4 right-4 z-10 m-0 flex list-none flex-col items-end gap-2 p-0"
  aria-label="Gesture tips"
>
  {#each tips as tip, i}
    <li>
      <button
        type="button"
        aria-expanded={open[i]}
        aria-label={tip.label}
        title={open[i] ? undefined : tip.label}
        onclick={() => toggle(i)}
        class="pointer-events-auto flex cursor-pointer items-center rounded-full border p-1 text-[11.5px] backdrop-blur-sm transition-transform active:scale-95"
        style={`border-color: hsl(${hue} 70% 50% / 0.22); background: hsl(${hue} 90% 98% / 0.45); color: hsl(${hue} 30% 28% / 0.85);`}
      >
        <!-- text slides out to the left of the icon -->
        <span
          class={`grid transition-[grid-template-columns] duration-300 ease-out ${open[i] ? 'grid-cols-[1fr]' : 'grid-cols-[0fr]'}`}
        >
          <span class="min-w-0 overflow-hidden">
            <span
              class={`block whitespace-nowrap pl-2.5 pr-2 transition-opacity duration-200 ${open[i] ? 'opacity-100 delay-100' : 'opacity-0'}`}
            >
              {tip.text}
            </span>
          </span>
        </span>

        <span
          class="grid size-6 shrink-0 place-items-center rounded-full"
          style={`background: hsl(${hue} 85% 55% / 0.14); color: hsl(${hue} 80% 45%);`}
        >
          <tip.icon size={13} />
        </span>
      </button>
    </li>
  {/each}
</ul>