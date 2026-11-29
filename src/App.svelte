<script lang="ts">
  import { onMount } from 'svelte'
  import HomePage from '$lib/components/pages/HomePage.svelte'
  import GardenPage from '$lib/components/pages/GardenPage.svelte'
  import DesignerPage from '$lib/components/pages/DesignerPage.svelte'
  import Loader from '$lib/components/Loader.svelte'

  type View = 'home' | 'garden' | 'designer'
  type PlantedBloom = { hue: number; scale: number; message?: string }

  const labels: Record<View, string> = {
    home: 'Preparing your garden…',
    garden: 'Growing the garden…',
    designer: 'Opening the designer…',
  }

  let view: View = $state('home')
  let plantedBlooms: PlantedBloom[] = $state([])
  let loading = $state(true)
  let loadingTimer: ReturnType<typeof setTimeout> | undefined

  const showPageLoader = () => {
    clearTimeout(loadingTimer)
    loading = true
    loadingTimer = setTimeout(() => (loading = false), 800)
  }

  onMount(() => {
    showPageLoader()
    return () => clearTimeout(loadingTimer)
  })

  const navigate = (to: View) => {
    if (to === view) return
    if (to !== 'home') showPageLoader()
    view = to
  }

  const goHome = () => navigate('home')
  const goGarden = () => navigate('garden')
  const goDesigner = () => navigate('designer')
  const plantFlower = (bloom: PlantedBloom) => {
    plantedBlooms = [...plantedBlooms, bloom]
    goGarden()
  }
</script>

<Loader visible={loading} label={labels[view]} />

<main class="min-h-svh overflow-hidden">
  {#if view === 'home'}
    <HomePage onOpenGarden={goGarden} onOpenDesigner={goDesigner} />
  {:else if view === 'garden'}
    <GardenPage onGoHome={goHome} onOpenDesigner={goDesigner} {plantedBlooms} />
  {:else}
    <DesignerPage onGoHome={goHome} onGoGarden={goGarden} onPlantFlower={plantFlower} />
  {/if}
</main>