# OpenBloom

Create a flower with hand gestures and grow a personal digital garden.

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
