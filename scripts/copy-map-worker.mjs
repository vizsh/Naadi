// MapLibre GL starts its tile worker from a URL; the bundler does not serve it, so the worker is
// copied into public/ on install and the cluster page points MapLibre at it (setWorkerUrl).
import { copyFileSync, mkdirSync } from 'node:fs';
mkdirSync('public/maplibre', { recursive: true });
copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'public/maplibre/maplibre-gl-worker.mjs');
console.log('copied the MapLibre worker to public/maplibre');
