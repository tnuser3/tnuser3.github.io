# tnuser — personal website

Single-page portfolio site: an animated intro (waving liquid-glass hand
over a dithering shader background), followed by snap-scrolled skills
and contact screens.

## Stack

- [Next.js](https://nextjs.org) 16 (static export) + React 19
- Tailwind CSS 4
- framer-motion
- @paper-design/shaders-react

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build; the static export is written to `out/`
- `npm run lint` — eslint

`output: "export"` in `next.config.ts` makes every build emit a fully
static site into `out/`.
