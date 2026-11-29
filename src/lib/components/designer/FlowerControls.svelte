<script lang="ts">
  import Flower2 from '@lucide/svelte/icons/flower-2'
  import ChevronDown from '@lucide/svelte/icons/chevron-down'
  import { flowerKinds, type FlowerKind } from '$lib/flowers'

  type Props = {
    flowerType: FlowerKind
    petalHue: number
    bloomScale: number
    stemHeight: number
    message: string
    onPlantFlower: () => void
  }

  let {
    flowerType = $bindable(),
    petalHue = $bindable(),
    bloomScale = $bindable(),
    stemHeight = $bindable(),
    message = $bindable(),
    onPlantFlower,
  }: Props = $props()

  const swatches = [
    { name: 'Red', hue: 352 },
    { name: 'Rose', hue: 334 },
    { name: 'Coral', hue: 12 },
    { name: 'Amber', hue: 38 },
    { name: 'Violet', hue: 282 },
  ]

  const MAX_MESSAGE = 80

  const pct = (v: number, min: number, max: number) => ((v - min) / (max - min)) * 100

  // switching type also resets the petal colour to that flower's natural hue
  const onKindChange = () => {
    const kind = flowerKinds.find((k) => k.id === flowerType)
    if (kind) petalHue = kind.hue
  }

  let planting = $state(false)
  const plant = () => {
    if (planting) return
    planting = true
    setTimeout(() => {
      onPlantFlower()
      planting = false
    }, 450)
  }

  // ---------- shared Tailwind class sets ----------
  const label = 'text-[11px] font-bold uppercase tracking-[0.14em] text-ink'
  const value = 'font-mono text-[11px] tabular-nums text-ink-soft'

  const field = [
    'h-[42px] w-full rounded-[14px] border border-line bg-white text-sm text-ink transition',
    'hover:border-accent/45',
    'focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20 focus-visible:outline-none',
  ].join(' ')

  const swatch =
    'size-[26px] rounded-full border-2 border-white bg-(--c) transition hover:scale-110'

  // range sliders: styled through arbitrary pseudo-element variants, track colour comes from --track
  const range = [
    'm-0 h-[18px] w-full cursor-pointer appearance-none bg-transparent',
    // track
    '[&::-webkit-slider-runnable-track]:h-1.5 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[image:var(--track)]',
    '[&::-moz-range-track]:h-1.5 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-[image:var(--track)]',
    // thumb (webkit)
    '[&::-webkit-slider-thumb]:-mt-1.5 [&::-webkit-slider-thumb]:size-[18px] [&::-webkit-slider-thumb]:appearance-none',
    '[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-[color:var(--thumb,var(--color-accent))]',
    '[&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgba(28,21,23,0.25)]',
    '[&::-webkit-slider-thumb]:transition-transform [&:active::-webkit-slider-thumb]:scale-115',
    // thumb (firefox)
    '[&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px]',
    '[&::-moz-range-thumb]:border-[color:var(--thumb,var(--color-accent))] [&::-moz-range-thumb]:bg-white',
    '[&::-moz-range-thumb]:shadow-[0_2px_8px_rgba(28,21,23,0.25)]',
  ].join(' ')

  const hueTrack =
    '[--track:linear-gradient(to_right,hsl(0_80%_55%),hsl(60_80%_55%),hsl(120_80%_50%),hsl(180_80%_50%),hsl(240_80%_60%),hsl(300_80%_55%),hsl(360_80%_55%))]'
  const fillTrack =
    '[--track:linear-gradient(to_right,var(--color-accent)_var(--p),rgba(28,21,23,0.12)_var(--p))]'
</script>

<section
  class="rounded-3xl border border-white/70 bg-white/80 p-4 shadow-[0_20px_60px_-20px_rgba(120,20,30,0.3)] backdrop-blur-xl"
  aria-label="Flower controls"
>
  <div class="grid gap-4">
    <!-- flower type -->
    <label class="grid gap-2">
      <span class={label}>Flower</span>
      <span class="relative block">
        <select
          class={`${field} cursor-pointer appearance-none pl-3.5 pr-9 font-semibold`}
          bind:value={flowerType}
          onchange={onKindChange}
          aria-label="Flower type"
        >
          {#each flowerKinds as kind}
            <option value={kind.id}>{kind.label}</option>
          {/each}
        </select>
        <ChevronDown size={16} class="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
      </span>
    </label>

    <!-- colour -->
    <div class="grid gap-2.5">
      <span class="flex items-center justify-between">
        <span class={label}>Petal colour</span>
        <output class={value}>{petalHue}</output>
      </span>
      <div class="flex items-center justify-between">
        {#each swatches as s}
          {@const active = Math.abs(petalHue - s.hue) < 5}
          <button
            type="button"
            class={`${swatch} ${active ? 'scale-110 shadow-[0_0_0_2px_var(--c)]' : 'shadow-[0_0_0_1px_rgba(28,21,23,0.14)]'}`}
            style={`--c: hsl(${s.hue} 80% 52%)`}
            aria-label={s.name}
            onclick={() => (petalHue = s.hue)}
          ></button>
        {/each}
      </div>
      <input
        type="range"
        min="0"
        max="360"
        bind:value={petalHue}
        class={`${range} ${hueTrack}`}
        style={`--thumb: hsl(${petalHue} 80% 52%)`}
        aria-label="Petal hue"
      />
    </div>

    <label class="grid gap-2">
      <span class="flex items-center justify-between">
        <span class={label}>Bloom</span>
        <output class={value}>{Number(bloomScale).toFixed(2)}</output>
      </span>
      <input
        type="range"
        min="0.78"
        max="1.28"
        step="0.01"
        bind:value={bloomScale}
        class={`${range} ${fillTrack}`}
        style={`--p: ${pct(bloomScale, 0.78, 1.28)}%`}
      />
    </label>

    <label class="grid gap-2">
      <span class="flex items-center justify-between">
        <span class={label}>Stem</span>
        <output class={value}>{stemHeight}</output>
      </span>
      <input
        type="range"
        min="138"
        max="216"
        step="1"
        bind:value={stemHeight}
        class={`${range} ${fillTrack}`}
        style={`--p: ${pct(stemHeight, 138, 216)}%`}
      />
    </label>

    <!-- message -->
    <label class="grid gap-2">
      <span class="flex items-center justify-between">
        <span class={label}>Message</span>
        <output class={value}>{message.length}/{MAX_MESSAGE}</output>
      </span>
      <input
        type="text"
        class={`${field} px-3.5 placeholder:text-ink-soft/70`}
        bind:value={message}
        maxlength={MAX_MESSAGE}
        placeholder="Add a note to your flower…"
        autocomplete="off"
      />
    </label>

    <button
      type="button"
      onclick={plant}
      disabled={planting}
      class="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-7 text-[15px] font-semibold text-white shadow-[0_12px_28px_-8px_rgba(229,56,59,0.75)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_34px_-8px_rgba(229,56,59,0.85)] active:translate-y-0 active:scale-95 disabled:opacity-80"
    >
      <Flower2 size={18} class={planting ? 'animate-spin' : ''} />
      <span>{planting ? 'Planting…' : 'Plant flower'}</span>
    </button>
  </div>
</section>