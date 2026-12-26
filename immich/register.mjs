// Preloaded via NODE_OPTIONS=--import (see README.md).
// When Immich loads map.repository.js, append a call that wraps reverseGeocode().
// Nothing on disk in the image is modified.
import { registerHooks } from 'node:module';

const TARGET = '/dist/repositories/map.repository.js';
const PATCH = new URL('./patch.mjs', import.meta.url).href;

registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!url.split('?')[0].endsWith(TARGET)) return result;
    try {
      const source = typeof result.source === 'string' ? result.source : new TextDecoder().decode(result.source);
      if (!/export \{[^}]*\bMapRepository\b/.test(source)) {
        console.error('[nearest-town] MapRepository export not found; using built-in geocoder');
        return result;
      }
      return { ...result, source: `${source}\nimport { install as __nearestTownInstall } from ${JSON.stringify(PATCH)};\n__nearestTownInstall(MapRepository);\n` };
    } catch (error) {
      console.error('[nearest-town] could not patch; using built-in geocoder:', error);
      return result;
    }
  },
});
