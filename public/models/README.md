# Put your models here

The home page's hero (see `website/components/home-v2`) cycles through the
models listed in `manifest.json`. Add `.glb` /
`.gltf` files to this folder, then add one line per model to
`website/public/models/manifest.json`:

```json
[
  "/models/model-a.glb",
  "/models/model-b.glb"
]
```

The list is fetched at runtime from `/models/manifest.json` (see
`MANIFEST_URL` in `website/components/home-v2/plasma-hero-engine.ts`) — adding or
removing models needs no code changes.

- Clicking / tapping the hero canvas wipes to the next model with a scan grid;
  models that have not been prefetched yet load on demand.
- `.glb` files carry their textures internally. If you use `.gltf`, place its
  `.bin` and texture files next to it (relative paths must stay intact).
- Draco / Meshopt / KTX2 compressed assets are supported automatically — the
  decoder wasm files are self-hosted in `website/public/decoders/`.
- Every model is auto-centered and uniformly scaled to the same height, so
  all models are viewed at the same scale.
- The first model that loads is shown as soon as it arrives; the rest are
  prefetched in the background. A failing model is logged and skipped by the
  cycle; a broken manifest stops the hero.
