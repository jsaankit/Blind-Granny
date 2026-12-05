# Runtime assets

The user-supplied source archives remain in [`jsaankit/hush`](https://github.com/jsaankit/hush). Selected individual FBX and GLB models are referenced by `src/systems/assets.js` and loaded on demand.

This folder is reserved for optimized local copies that have been extracted from those archives, checked for topology/scale/orientation, compressed, and cleared for redistribution by their individual licenses.

Do not put the full unoptimized archives here. Keep the initial download small for mobile and TV browsers. Add an asset only after documenting its exact source and license in `ASSET_REGISTER.md`.
