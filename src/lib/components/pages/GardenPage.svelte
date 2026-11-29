<script lang="ts">
  import { onMount } from 'svelte'
  import * as THREE from 'three'
  import AppDock from '$lib/components/AppDock.svelte'

  type Bloom = { left: string; top: string; scale: number; hue: number; delay: string }

  type Props = {
    onGoHome: () => void
    onOpenDesigner: () => void
    plantedBlooms: { hue: number; scale: number }[]
  }

  let { onGoHome, onOpenDesigner, plantedBlooms }: Props = $props()

  const gardenBlooms: Bloom[] = [
    { left: '16%', top: '66%', scale: 0.66, hue: 350, delay: '-1.3s' },
    { left: '31%', top: '72%', scale: 0.54, hue: 42, delay: '-0.2s' },
    { left: '60%', top: '69%', scale: 0.7, hue: 4, delay: '-0.8s' },
    { left: '76%', top: '61%', scale: 0.58, hue: 336, delay: '-1.8s' },
    { left: '86%', top: '77%', scale: 0.5, hue: 18, delay: '-0.6s' },
  ]
  const plantingSpots = ['22%', '40%', '52%', '69%', '82%']
  const flowers: Bloom[] = $derived([
    ...gardenBlooms,
    ...plantedBlooms.map((bloom, index) => ({
      left: plantingSpots[index % plantingSpots.length],
      top: `${58 + (index % 3) * 5}%`,
      scale: bloom.scale * 0.58,
      hue: bloom.hue,
      delay: `${-(index % 5) * 0.4}s`,
    })),
  ])

  let host: HTMLDivElement
  let sync: ((list: Bloom[]) => void) | undefined

  // Re-run whenever the list of flowers changes (e.g. a new bloom gets planted)
  $effect(() => {
    sync?.(flowers)
  })

  // ---------- tweakables ----------
  const CAM_H = 4.6 // camera height above the ground
  const PITCH = 0.36 // radians looking down (~21°). Bigger = more top-down
  const CURVE = 0.0012 // how fast the world bends away. Bigger = smaller planet
  const FOG_COLOR = 0xfbf3f2 // must match `horizon` in the sky shader below
  const FOG_DENSITY = 0.013 // bigger = thicker mist
  const FIELD_HUES = [350, 355, 0, 4, 8, 346] // poppy reds
  const ACCENT_HUES = [336, 18, 46] // a few pink, orange and gold ones
  const ACCENT_CHANCE = 0.06

  // ---------- terrain ----------
  const terrainY = (x: number, z: number) =>
    2.4 * Math.sin(x * 0.035 + 1.2) * Math.cos(z * 0.03 + 0.4) +
    1.1 * Math.sin(x * 0.09 + z * 0.06) +
    0.5 * Math.cos(z * 0.13 - x * 0.05)

  /** random point in a disc, never behind the camera */
  const sampleDisk = (cx: number, cz: number, R: number) => {
    for (;;) {
      const a = Math.random() * Math.PI * 2
      const r = R * Math.sqrt(Math.random())
      const x = cx + Math.cos(a) * r
      const z = cz + Math.sin(a) * r
      if (z < 10) return { x, z }
    }
  }

  // ---------- geometry helpers ----------
  const smoothstep = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }

  /** Poppy-style cup head: dished disc, 4 soft lobes, ruffled edge, dark centre. Base sits at y = 1. */
  const headGeometry = (rings: number, seg: number, size: number, ruffle: number) => {
    const pos: number[] = []
    const col: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= rings; i++) {
      const r = i / rings
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2
        const rad = r * (1 + 0.16 * Math.cos(a * 4)) * size
        const y = size * 0.5 * Math.pow(r, 2.2) + ruffle * size * Math.sin(a * 9 + r * 5) * r * r * r
        pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad)

        const petal = 0.5 + 0.5 * smoothstep(0.2, 0.9, r)
        const shade = (0.05 + (petal - 0.05) * smoothstep(0.13, 0.25, r)) * (0.93 + 0.07 * Math.sin(a * 20))
        col.push(shade, shade, shade)
      }
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < seg; j++) {
        const a = i * (seg + 1) + j
        const b = a + 1
        const c = a + seg + 1
        const d = c + 1
        idx.push(a, c, b, b, c, d)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    geo.rotateX(0.35) // cups open mostly upward, tilted a little toward the camera
    geo.translate(0, 1, 0)
    return geo
  }

  const leafGeometry = (len: number, width: number) => {
    const geo = new THREE.PlaneGeometry(1, 1, 4, 10)
    const p = geo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const s = p.getX(i) * 2
      const v = p.getY(i) + 0.5
      const w = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.7)), 0.8)
      p.setXYZ(i, s * 0.5 * width * w, v * len, 0.06 * v * v * len - 0.03 * s * s * w)
    }
    geo.computeVertexNormals()
    return geo
  }

  const radialTexture = (inner: string, outer: string) => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, inner)
    grad.addColorStop(1, outer)
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }

  onMount(() => {
    const small = innerWidth < 700
    const FIELD = small ? 3000 : 7000
    const GRASS = small ? 26000 : 60000
    const MAX_HERO = 80
    const FIREFLIES = 140 // drifting pollen specks

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500)
    camera.rotation.order = 'YXZ'
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.toneMapping = THREE.NoToneMapping // ACES washes out reds on a bright scene
    renderer.setClearColor(FOG_COLOR)
    renderer.domElement.className = 'absolute inset-0 h-full w-full'
    host.appendChild(renderer.domElement)

    const uTime = { value: 0 }
    const uCurve = { value: CURVE }

    // ---------- misty sky ----------
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 horizon = vec3(0.984, 0.953, 0.949); // = FOG_COLOR
            vec3 top = vec3(1.0, 0.992, 0.99);
            vec3 col = mix(horizon, top, smoothstep(0.0, 0.6, d.y));

            // blush of a hidden sun behind the field
            float s = max(dot(d, normalize(vec3(0.3, 0.25, -1.0))), 0.0);
            col = mix(col, vec3(1.0, 0.78, 0.78), pow(s, 6.0) * 0.55);
            col += vec3(1.0, 0.9, 0.85) * pow(s, 180.0) * 0.4;

            gl_FragColor = vec4(col, 1.0); // sRGB, matches the fog exactly
          }`,
      }),
    )
    sky.renderOrder = -1
    scene.add(sky)

    scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY)

    // ---------- soft daylight ----------
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9c4, 1.5))
    const sun = new THREE.DirectionalLight(0xffe9df, 2.0) // behind the field, rim-lights the petals
    sun.position.set(15, 17, -50)
    scene.add(sun)
    const key = new THREE.DirectionalLight(0xffffff, 1.0)
    key.position.set(-8, 12, 14)
    scene.add(key)

    // ---------- shared material patch: wind + planet curvature + glow ----------
    const patchMaterial = (mat: THREE.MeshStandardMaterial, glow: number, amp: number) => {
      mat.customProgramCacheKey = () => `world-${glow}-${amp}`
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uTime
        shader.uniforms.uCurve = uCurve
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uCurve;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            #ifdef USE_INSTANCING
              vec3 ip = vec3(instanceMatrix[3]);
            #else
              vec3 ip = vec3(0.0);
            #endif
            float h = max(transformed.y, 0.0);
            float gust = sin(uTime * 0.6 + ip.x * 0.15 + ip.z * 0.1);
            float w = sin(uTime * 1.6 + ip.x * 0.7 + ip.z * 0.5) * 0.5 + gust;
            transformed.x += w * ${amp.toFixed(3)} * h * h;
            transformed.z += cos(uTime * 1.3 + ip.z * 0.6) * ${(amp * 0.6).toFixed(3)} * h * h;`,
          )
          .replace(
            '#include <project_vertex>',
            `vec4 wp = vec4( transformed, 1.0 );
            #ifdef USE_BATCHING
              wp = batchingMatrix * wp;
            #endif
            #ifdef USE_INSTANCING
              wp = instanceMatrix * wp;
            #endif
            wp = modelMatrix * wp;
            vec2 cd = wp.xz - cameraPosition.xz;
            wp.y -= uCurve * dot( cd, cd );
            vec4 mvPosition = viewMatrix * wp;
            gl_Position = projectionMatrix * mvPosition;`,
          )
        if (glow > 0) {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(2)};`,
          )
        }
      }
    }

    // ---------- rolling hills ----------
    const groundGeo = new THREE.PlaneGeometry(400, 400, 160, 160)
    groundGeo.rotateX(-Math.PI / 2)
    groundGeo.translate(0, 0, -140)
    const gp = groundGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < gp.count; i++) gp.setY(i, terrainY(gp.getX(i), gp.getZ(i)))
    groundGeo.computeVertexNormals()
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xa9c09a, emissive: 0x2b3a2a, roughness: 1 })
    patchMaterial(groundMat, 0, 0)
    scene.add(new THREE.Mesh(groundGeo, groundMat))

    // ---------- instanced field ----------
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()

    const stemGeo = new THREE.CylinderGeometry(0.008, 0.016, 1, 5, 8, true)
    stemGeo.translate(0, 0.5, 0)

    const makeFlowerSet = (count: number, headGeo: THREE.BufferGeometry, glow: number) => {
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x5f8a58, roughness: 0.8 })
      const headMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })
      patchMaterial(stemMat, 0, 0.07)
      patchMaterial(headMat, glow, 0.07)
      const stems = new THREE.InstancedMesh(stemGeo, stemMat, count)
      const heads = new THREE.InstancedMesh(headGeo, headMat, count)
      stems.frustumCulled = heads.frustumCulled = false
      scene.add(stems, heads)
      return { stems, heads }
    }

    // field flowers: half in a dense disc around the camera, half in a huge disc so there are no edges
    const field = makeFlowerSet(FIELD, headGeometry(5, 28, 0.24, 0.08), 0.12)
    for (let i = 0; i < FIELD; i++) {
      const { x, z } = i % 2 === 0 ? sampleDisk(0, -8, 42) : sampleDisk(0, -40, 110)
      dummy.position.set(x, terrainY(x, z), z)
      dummy.rotation.set((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 0.12)
      dummy.scale.setScalar(0.9 + Math.random() * 0.7)
      dummy.updateMatrix()
      field.stems.setMatrixAt(i, dummy.matrix)
      field.heads.setMatrixAt(i, dummy.matrix)
      const pool = Math.random() < ACCENT_CHANCE ? ACCENT_HUES : FIELD_HUES
      const hue = pool[Math.floor(Math.random() * pool.length)] + (Math.random() - 0.5) * 10
      color.setHSL(((hue + 360) % 360) / 360, 0.8, 0.44 + Math.random() * 0.08, THREE.SRGBColorSpace)
      field.heads.setColorAt(i, color)
    }

    // dense grass: darker base, lighter tips
    const bw = 0.045
    const bladeGeo = new THREE.BufferGeometry()
    bladeGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-bw, 0, 0, bw, 0, 0, 0, 1, 0, bw, 0, 0, -bw, 0, 0, 0, 1, 0], 3),
    )
    bladeGeo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
    bladeGeo.setAttribute(
      'color',
      new THREE.Float32BufferAttribute([0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1, 1, 1, 0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1, 1, 1], 3),
    )
    const bladeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
    patchMaterial(bladeMat, 0.08, 0.22)
    const grass = new THREE.InstancedMesh(bladeGeo, bladeMat, GRASS)
    grass.frustumCulled = false
    for (let i = 0; i < GRASS; i++) {
      const { x, z } = i % 20 < 11 ? sampleDisk(0, -6, 38) : sampleDisk(0, -40, 110)
      dummy.position.set(x, terrainY(x, z), z)
      dummy.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35)
      dummy.scale.set(1, 0.5 + Math.random() * 0.65, 1)
      dummy.updateMatrix()
      grass.setMatrixAt(i, dummy.matrix)
      const patch = 0.05 * Math.sin(x * 0.2) * Math.cos(z * 0.17) // light/dark streaks across the hills
      color.setHSL((85 + Math.random() * 30) / 360, 0.35, 0.42 + Math.random() * 0.14 + patch, THREE.SRGBColorSpace)
      grass.setColorAt(i, color)
    }
    scene.add(grass)

    // ---------- hero flowers (your garden + planted blooms) ----------
    const hero = makeFlowerSet(MAX_HERO, headGeometry(8, 48, 0.26, 0.12), 0.18)
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4f8a5a, roughness: 0.6, side: THREE.DoubleSide })
    patchMaterial(leafMat, 0, 0.07)
    const heroLeaves = new THREE.InstancedMesh(leafGeometry(0.5, 0.17), leafMat, MAX_HERO * 2)
    heroLeaves.frustumCulled = false
    scene.add(heroLeaves)

    // soft tinted halo behind each hero bloom (normal blending so it shows on light backgrounds)
    const glowTex = radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)')
    const heroGlows = Array.from({ length: MAX_HERO }, () => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.25 }),
      )
      s.visible = false
      scene.add(s)
      return s
    })
    const heroBase = Array.from({ length: MAX_HERO }, () => new THREE.Vector3())
    let heroCount = 0

    const leafLocal = new THREE.Object3D()
    leafLocal.rotation.order = 'YZX'
    const leafMatrix = new THREE.Matrix4()

    const place = (left: string, top: string) => {
      const x = (parseFloat(left) - 50) * 0.14
      const z = 3 - (100 - parseFloat(top)) * 0.2
      return { x, z, y: terrainY(x, z) }
    }

    sync = (list) => {
      const n = Math.min(list.length, MAX_HERO)
      for (let i = 0; i < MAX_HERO; i++) heroGlows[i].visible = i < n
      for (let i = 0; i < n; i++) {
        const f = list[i]
        const { x, y, z } = place(f.left, f.top)
        const s = f.scale * 3.4
        dummy.position.set(x, y, z)
        dummy.rotation.set(0, Math.sin(i * 7.3) * 0.5, Math.sin(i * 3.1) * 0.04)
        dummy.scale.setScalar(s)
        dummy.updateMatrix()
        hero.stems.setMatrixAt(i, dummy.matrix)
        hero.heads.setMatrixAt(i, dummy.matrix)
        color.setHSL(f.hue / 360, 0.85, 0.5, THREE.SRGBColorSpace)
        hero.heads.setColorAt(i, color)

        for (let k = 0; k < 2; k++) {
          leafLocal.position.set(0, 0.28 + k * 0.2, 0)
          leafLocal.rotation.set(0, k * Math.PI + 0.5, -1.0)
          leafLocal.updateMatrix()
          leafMatrix.multiplyMatrices(dummy.matrix, leafLocal.matrix)
          heroLeaves.setMatrixAt(i * 2 + k, leafMatrix)
        }

        heroBase[i].set(x, y + s * 1.05, z)
        heroGlows[i].scale.setScalar(s * 1.7)
        ;(heroGlows[i].material as THREE.SpriteMaterial).color.setHSL(f.hue / 360, 0.9, 0.78, THREE.SRGBColorSpace)
      }
      heroCount = n
      hero.stems.count = hero.heads.count = n
      heroLeaves.count = n * 2
      hero.stems.instanceMatrix.needsUpdate = true
      hero.heads.instanceMatrix.needsUpdate = true
      if (hero.heads.instanceColor) hero.heads.instanceColor.needsUpdate = true
      heroLeaves.instanceMatrix.needsUpdate = true
    }
    sync(flowers)

    // ---------- drifting pollen ----------
    const flyBase = new Float32Array(FIREFLIES * 3)
    const flyLive = new Float32Array(FIREFLIES * 3)
    const flyPhase = new Float32Array(FIREFLIES)
    for (let i = 0; i < FIREFLIES; i++) {
      const { x, z } = sampleDisk(0, -12, 45)
      flyBase[i * 3] = x
      flyBase[i * 3 + 1] = 0.8 + Math.random() * 3
      flyBase[i * 3 + 2] = z
      flyPhase[i] = Math.random()
    }
    const flyGeo = new THREE.BufferGeometry()
    flyGeo.setAttribute('position', new THREE.BufferAttribute(flyLive, 3))
    flyGeo.setAttribute('aPhase', new THREE.BufferAttribute(flyPhase, 1))
    const uPx = { value: renderer.getPixelRatio() }
    scene.add(
      new THREE.Points(
        flyGeo,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { uTime, uCurve, uPx },
          vertexShader: `
            attribute float aPhase;
            uniform float uTime;
            uniform float uCurve;
            uniform float uPx;
            varying float vGlow;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vec2 cd = wp.xz - cameraPosition.xz;
              wp.y -= uCurve * dot(cd, cd);
              vec4 mv = viewMatrix * wp;
              vGlow = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.2 + aPhase * 6.2831));
              gl_PointSize = (0.09 * uPx * 600.0) / max(-mv.z, 0.5);
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: `
            varying float vGlow;
            void main() {
              float d = length(gl_PointCoord - 0.5);
              float a = smoothstep(0.5, 0.15, d);
              gl_FragColor = vec4(0.9, 0.22, 0.26, a * vGlow * 0.7);
            }`,
        }),
      ),
    )

    // ---------- camera control ----------
    let dolly = 0
    let dollyTarget = 0
    let yaw = 0
    let pitch = 0
    let yawTarget = 0
    let pitchTarget = 0
    let camY = terrainY(0, 6) + CAM_H

    const onWheel = (e: WheelEvent) => {
      dollyTarget = Math.min(0, Math.max(-22, dollyTarget - e.deltaY * 0.012))
    }
    const onPointer = (e: PointerEvent) => {
      const r = host.getBoundingClientRect()
      yawTarget = ((e.clientX - r.left) / r.width - 0.5) * 0.64 // ±18°: always stays inside the field
      pitchTarget = ((e.clientY - r.top) / r.height - 0.5) * 0.3
    }
    host.addEventListener('wheel', onWheel, { passive: true })
    host.addEventListener('pointermove', onPointer)

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      uPx.value = renderer.getPixelRatio()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()

    // ---------- loop ----------
    const clock = new THREE.Clock()
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const t = clock.getElapsedTime()
      uTime.value = t

      dolly += (dollyTarget - dolly) * 0.06
      yaw += (yawTarget - yaw) * 0.05
      pitch += (pitchTarget - pitch) * 0.05

      const cx = Math.sin(t * 0.2) * 0.25
      const cz = 6 + dolly + Math.sin(t * 0.15) * 0.5
      camY += (terrainY(cx, cz) + CAM_H - camY) * 0.08 // ride over the hills
      camera.position.set(cx, camY + Math.sin(t * 0.3) * 0.04, cz)
      camera.rotation.set(-(PITCH + pitch), -yaw, 0)
      sky.position.copy(camera.position)

      // halos follow their flowers, bent down with the planet
      for (let i = 0; i < heroCount; i++) {
        const b = heroBase[i]
        const dx = b.x - camera.position.x
        const dz = b.z - camera.position.z
        heroGlows[i].position.set(b.x, b.y - CURVE * (dx * dx + dz * dz), b.z)
        heroGlows[i].material.opacity = 0.22 + 0.08 * Math.sin(t * 1.2 + i)
      }

      // pollen drifts and hovers over the hills
      for (let i = 0; i < FIREFLIES; i++) {
        const x = flyBase[i * 3] + Math.sin(t * 0.3 + i) * 0.8
        const z = flyBase[i * 3 + 2] + Math.cos(t * 0.27 + i * 1.3) * 0.8
        flyLive[i * 3] = x
        flyLive[i * 3 + 1] = terrainY(x, z) + flyBase[i * 3 + 1] + Math.sin(t * 0.5 + i * 2.1) * 0.5
        flyLive[i * 3 + 2] = z
      }
      flyGeo.attributes.position.needsUpdate = true

      renderer.render(scene, camera)
    }
    frame()

    return () => {
      sync = undefined
      cancelAnimationFrame(raf)
      observer.disconnect()
      host.removeEventListener('wheel', onWheel)
      host.removeEventListener('pointermove', onPointer)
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
      glowTex.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  })
</script>

<section
  class="greenhouse page-backdrop relative min-h-[100svh] w-full overflow-hidden p-7"
  aria-labelledby="garden-title"
>
  <div bind:this={host} class="absolute inset-0 z-0"></div>

  <p class="pointer-events-none absolute bottom-28 left-1/2 z-10 m-0 -translate-x-1/2 text-[11px] font-bold uppercase tracking-[0.2em] text-ink-soft">
    Scroll to wander · move to look around
  </p>

  <AppDock onGoHome={onGoHome} onGoDesigner={onOpenDesigner} />
</section>