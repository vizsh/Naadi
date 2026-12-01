// Shrinks the Blender exports for phones on mobile data. Reads the originals in
// scripts/models-src/ (as scripts/blender/ writes them) and writes public/models/:
// welded and quantised geometry with Meshopt compression (EXT_meshopt_compression), and the
// baked occlusion maps resized to 512 px JPEG. The twin decodes Meshopt with three's own decoder.
//   node scripts/compress-models.mjs
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const SRC = 'scripts/models-src', OUT = 'public/models';
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

let before = 0, after = 0;
for (const f of readdirSync(SRC).filter((x) => x.endsWith('.glb'))) {
  const doc = await io.read(join(SRC, f));
  await doc.transform(
    dedup(),
    weld(),
    quantize(),
    textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [512, 512], quality: 82 }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  await io.write(join(OUT, f), doc);
  const a = statSync(join(SRC, f)).size, b = statSync(join(OUT, f)).size;
  before += a; after += b;
  console.log(`${f.padEnd(22)} ${(a / 1024).toFixed(0).padStart(5)} KB → ${(b / 1024).toFixed(0).padStart(5)} KB`);
}
console.log(`${'all'.padEnd(22)} ${(before / 1024).toFixed(0).padStart(5)} KB → ${(after / 1024).toFixed(0).padStart(5)} KB`);
