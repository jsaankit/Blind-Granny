# GitHub and Vercel setup

## Repositories
- Game source: [`jsaankit/Blind-Granny`](https://github.com/jsaankit/Blind-Granny), branch `main`.
- User-provided binary asset library: [`jsaankit/hush`](https://github.com/jsaankit/hush), branch `main`.

Keep these repositories separate: source and documentation belong here; original binary archives remain in the asset library unless a reviewed, optimized copy is deliberately added.

## Vercel import (when ready)
1. Open Vercel and choose **Add New → Project**.
2. Import GitHub repository `jsaankit/Blind-Granny`.
3. Choose **Other** as the framework preset.
4. Leave the Build Command empty.
5. Set Output Directory to `.`.
6. Deploy the static project.

`index.html` is the root entry point. The page loads Three.js and example loaders from jsDelivr as ES modules. The target browser must support WebGL 2, ES modules, pointer/touch input and outbound HTTPS access to both jsDelivr and raw.githubusercontent.com.

## Local checks
Run:
```bash
npm run check
```
Serve locally:
```bash
npm run serve
```
Then visit `http://localhost:4173`.

Do not mark a deployment as verified until it has been opened and played on desktop and the intended mobile/TV browsers.
