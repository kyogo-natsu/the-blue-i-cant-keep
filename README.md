# The Blue I Could Not Keep — complete zine

A Three.js ring-bound zine using all **43 supplied designs**, in the confirmed `zine1-01.jpg` through `zine1-43.jpg` order. No placeholder artwork remains in the book.

## Website and deployment

This repository is a static Vite website. GitHub Pages serves the contents of `dist/`, never the offline single-file HTML.

1. Create a public repository named `the-blue-i-cant-keep` in `kyogo-natsu`.
2. Push this source to `main`.
3. In repository **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**.
4. Run **Deploy zine to GitHub Pages** in Actions if the first push ran before Pages was enabled.

The workflow tests source checksums and book geometry, builds, deploys, then checks the live site with desktop and mobile Chromium. Screenshots and a JSON report are available as the `live-site-checks` Actions artifact. All three jobs must pass before treating the release as verified.

The expected address for this repository is `https://kyogo-natsu.github.io/the-blue-i-cant-keep/`. It becomes available only after a successful deployment. Other repository names are supported automatically through `GITHUB_REPOSITORY`; set `SITE_URL` for a custom site origin if needed. No paid services or custom domain are required.

The initial render waits for the cover only. Two concurrent texture jobs fetch the current view and its neighbors with navigation requests prioritized. Thumbnail jumps load their target directly. 3D textures use lossless browser-canvas caches in `public/render/` only when smaller than the originals; other pages retain the original download and existing in-memory resize. Hidden thumbnails use small WebP derivatives; full original JPEGs are retained byte-for-byte for reading view. Failed adjacent prefetches can be retried by navigating again.

Open Graph and Twitter Card metadata use an absolute 1200 × 630 preview of the actual Immersion / the sea spread (original pages 16–17). `public/share-immersion-v2.jpg` is a browser capture with only the external icon controls hidden. No artwork was changed for the preview. X decides when to refresh its cached card.

## Book construction

- 43 unchanged original images, plus one unprinted inside back cover: **22 physical double-sided leaves**.
- The unprinted inside is the reverse of the yellow back cover. It keeps all supplied designs in order and places image 42 directly beneath the final window.
- Image 43's blue square is an actual rectangular cutout through both faces and the cover thickness. It reveals image 42's water when the back cover is closed. Cut edges cast shadows; reading mode also reveals the underlying water page.
- Binder holes are real geometry, not fragment-shader-only transparency. During turning, each hole follows its ring's tilted circular path. The bound margin stays rigid; subtle bending begins beyond it.
- Both rings have continuous visible arcs. Their clasps remain underneath the paper piles.
- Paper and cover thickness are included in the stack heights. All surface/edge meshes share a conforming subdivision pattern to prevent cracks during bending.
- The surface is fine matte black laminate with neutral studio lighting, microscopic bump texture, minimal specular reflection and tight contact shadows. There are no visible table edges, horizon, decorative patterns or lighting halos.
- Printed artwork uses an unlit `MeshBasicMaterial` with sRGB texture/output handling and no tone mapping. Separate black `ShadowMaterial` receivers share its real deformed/cut geometry and only darken the artwork. Studio lights continue to illuminate metal rings, paper edges and the matte tabletop.
- The interface has no visible text. Controls and accessibility labels are English. Artwork retains all its supplied printed text.

## Controls

Click a page or drag horizontally to turn it. Short drags return. Arrow icons move backward and forward; the magnifier opens reading view. The grid opens the 43 supplied page thumbnails. The upload icon replaces a selected page for the current session.

Scroll the mouse wheel over the 3D book to zoom around the pointer, from fitted view to 3.5×. Scroll up to enlarge and down to reduce. Press 0 to fit again; zoom does not move the camera into the turning pages.

Keyboard: Left/Right to turn, Home to return to the cover and fit the view, 0 to reset zoom, Escape to close overlays. Reading view stacks pages vertically on phones.

## Configuration

`src/artwork.js` is the ordered artwork manifest, with cutout coordinates and the unprinted inside back cover. `src/config.js` centralizes dimensions, paper thickness, bend, duration, ring sizing and the 3D texture resolution limit.

Original image bytes remain in `public/pages/zine1-*.jpg`. Source SHA-256 digests and the sequence are recorded in `source-artwork/manifest.json`. The first 9 originals come from the supplied part1 ZIP; pages 10–43 come from the individually uploaded images. The image bytes were copied without editing or color correction. The 3D viewer loads the supplied images and limits the longest texture edge to 2048 pixels or the device limit, whichever is lower. Reading view uses the full supplied images, and the page index uses lightweight thumbnails. The print layer is now independent of lighting, preserving image colors instead of treating artwork as physically lit diffuse reflectance. No source image conversion, exposure adjustment or saturation compensation is applied.

The blue rectangle on the supplied 1780 × 1376 back cover is located at approximately x=647–1178, y=422–954. Its normalized coordinates are in `src/artwork.js`; front/back cutout placement is mirrored automatically.

## Develop and rebuild

```sh
npm ci
npm run dev
npm test
node scripts/verify-originals.mjs
npm run build
npm run preview -- --port 3001
# In a separate terminal, after installing Playwright Chromium:
npx playwright install chromium
node scripts/verify-live.mjs http://127.0.0.1:3001/the-blue-i-cant-keep/
```

To regenerate texture caches, run the dev server and `node scripts/prepare-render-assets.mjs` (requires Python/Pillow locally). The browser performs the same resize as the viewer; the utility verifies lossless RGB round trips. The deployment uses the checked-in caches and needs no Python.

`CHROMIUM_EXECUTABLE_PATH` optionally selects an installed Chromium binary for the browser check. Development uses port 3000; the example preview uses 3001. Static assets use Vite's repository base path. `0` resets the 3D zoom; the magnifier opens full original images.

The optional historical `scripts/package-standalone.mjs` utility is for offline exports only and is excluded from the deployment workflow. Offline exports are not needed to view or deploy the website.

Artwork is supplied by the project owner. No reuse license is granted for the artwork by this repository.

Reference: [zjy365/threejs-page-flip](https://github.com/zjy365/threejs-page-flip). This implementation is independent and includes no artwork or source code from that repository.
