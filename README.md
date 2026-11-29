<h1 align="center">OpenBloom</h1>

<p align="center">
  <a href="https://viteplus.dev"><img src="https://shieldcn.dev/badge/Vite%2B-8b5cf6.svg?logo=vite&logoColor=ffffff" alt="Vite+" /></a>
  <a href="https://svelte.dev"><img src="https://shieldcn.dev/badge/Svelte.svg?variant=branded&amp;brand=svelte" alt="Svelte"></a>
  <a href="https://www.typescriptlang.org"><img src="https://shieldcn.dev/badge/TypeScript-3178c6.svg?logo=typescript&logoColor=ffffff" alt="TypeScript"></a>
  <a href="https://tailwindcss.com"><img src="https://shieldcn.dev/badge/Tailwind_CSS-38bdf8.svg?logo=tailwindcss&logoColor=ffffff" alt="Tailwind CSS"></a>
</p>

<img width="1904" height="1064" alt="garden" src="https://github.com/user-attachments/assets/944ef57e-b325-4e5b-81db-32c0d7471bc4" />

---

## Features

- Design custom flowers with interactive controls and hand tracking
- Preview flowers in 3D
- Plant created blooms in your garden
- Navigate between the welcome page, garden, and flower designer

## Tech

- **Vite+** unified web toolchain
- **Svelte 5** + **TypeScript**
- **Tailwind CSS v4**
- **Three.js** for 3D flower previews
- **MediaPipe Tasks Vision** for hand tracking
- **Lucide Svelte**, **GSAP**, and **Motion** for icons and animation

## Getting started

OpenBloom uses [Vite+](https://viteplus.dev/guide/) and pnpm. Install the Vite+
CLI first, then install the project dependencies:

```bash
vp install
vp dev
```

Open the local URL printed in your terminal.

## Commands

| Command      | Description                           |
| ------------ | ------------------------------------- |
| `vp install` | Install project dependencies          |
| `vp dev`     | Start the development server          |
| `vp check`   | Format, lint, and type-check the code |
| `vp test`    | Run the Vitest test suite             |
| `vp build`   | Build for production                  |
| `vp preview` | Preview the production build          |

There are no tests in the project yet. Use `vp run <name>` to run a
`package.json` script when it differs from a Vite+ built-in command.
