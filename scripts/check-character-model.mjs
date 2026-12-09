// Checks a character .glb against the rig contract and budgets (plan/07 §A5, budget B8).
// Usage: node scripts/check-character-model.mjs [path-to.glb]   (default: the configured model)
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const siteRoot = path.resolve(import.meta.dirname, '..');
const arg = process.argv.slice(2).find((a) => !a.startsWith('-'));
const file = path.resolve(siteRoot, arg || 'public/models/character-placeholder.glb');
const isPlaceholder = path.basename(file).includes('placeholder');

const REQUIRED_NODES = ['head', 'neck', 'tail-01', 'tail-02', 'tail-03', 'tail-04', 'tail-05', 'tail-06', 'eye-l', 'eye-r'];
const REQUIRED_MATERIALS = ['head-tint', 'tail', 'eye', 'eye-highlight'];
const REQUIRED_CLIPS = ['idle', 'lookAround', 'reactToTile', 'intro', 'blink'];
const MAX_TRIANGLES = isPlaceholder ? 20_000 : 50_000;
const MAX_BYTES = isPlaceholder ? 150 * 1024 : 2 * 1024 * 1024;
const TARGET_BYTES = 500 * 1024;

if (!fs.existsSync(file)) {
  console.error(`check-character-model: file not found: ${file}`);
  process.exit(1);
}
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const bytes = fs.statSync(file).size;
const { json } = await io.binaryToJSON(fs.readFileSync(file));
const doc = await io.readBinary(fs.readFileSync(file));
const rootNode = doc.getRoot();

const nodeNames = new Set(rootNode.listNodes().map((n) => n.getName()));
const materialNames = new Set(rootNode.listMaterials().map((m) => m.getName()));
const clips = rootNode.listAnimations().map((a) => {
  let duration = 0;
  for (const s of a.listSamplers()) {
    const input = s.getInput();
    if (input) duration = Math.max(duration, input.getMax([])[0] ?? 0);
  }
  return { name: a.getName(), duration };
});
let triangles = 0;
let drawCalls = 0;
for (const mesh of rootNode.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    drawCalls++;
    const indices = prim.getIndices();
    const count = indices ? indices.getCount() : (prim.getAttribute('POSITION')?.getCount() ?? 0);
    triangles += count / 3;
  }
}
const textures = rootNode.listTextures().length;
const extensionsUsed = json.extensionsUsed ?? [];

const problems = [];
for (const n of REQUIRED_NODES) if (!nodeNames.has(n)) problems.push(`missing node "${n}"`);
for (const m of REQUIRED_MATERIALS) if (!materialNames.has(m)) problems.push(`missing material "${m}"`);
for (const c of REQUIRED_CLIPS) if (!clips.some((x) => x.name === c)) problems.push(`missing animation clip "${c}"`);
if (triangles > MAX_TRIANGLES) problems.push(`triangles ${triangles} > ${MAX_TRIANGLES}`);
if (bytes > MAX_BYTES) problems.push(`file size ${(bytes / 1024).toFixed(1)} KB > ${(MAX_BYTES / 1024).toFixed(0)} KB`);
if (!extensionsUsed.includes('EXT_meshopt_compression')) problems.push('EXT_meshopt_compression is not used (run: npx gltf-transform meshopt in.glb out.glb)');
if (textures > 2) problems.push(`textures ${textures} > 2`);

console.log(`check-character-model: ${path.relative(siteRoot, file).split(path.sep).join('/')}${isPlaceholder ? ' (placeholder budgets)' : ''}`);
console.log(`  size        ${(bytes / 1024).toFixed(1)} KB (cap ${(MAX_BYTES / 1024).toFixed(0)} KB${isPlaceholder ? '' : `, target ${(TARGET_BYTES / 1024).toFixed(0)} KB`})`);
console.log(`  triangles   ${triangles} (cap ${MAX_TRIANGLES})`);
console.log(`  primitives  ${drawCalls} in ${rootNode.listMaterials().length} materials (three.js batches by material; target <= 4 material groups)`);
console.log(`  textures    ${textures}`);
console.log(`  extensions  ${extensionsUsed.join(', ') || '(none)'}`);
console.log(`  nodes       ${REQUIRED_NODES.filter((n) => nodeNames.has(n)).length}/${REQUIRED_NODES.length} required present`);
console.log(`  materials   ${[...materialNames].join(', ')}`);
console.log(`  clips       ${clips.map((c) => `${c.name} ${c.duration.toFixed(2)}s`).join(', ')}`);
if (problems.length) {
  for (const p of problems) console.error(`  FAIL ${p}`);
  process.exit(1);
}
console.log('  OK');
