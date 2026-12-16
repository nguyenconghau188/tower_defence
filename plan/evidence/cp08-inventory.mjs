// Inspect the downloaded official archive after extraction, without conversion.
// node plan/evidence/cp08-inventory.mjs <extracted Ultimate Monsters directory>
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = process.argv[2];
if (!root) throw new Error('Supply extracted Ultimate Monsters directory');
const models = [];
for (const family of ['Big', 'Blob', 'Flying']) {
  for (const file of (await readdir(path.join(root, family, 'glTF'))).filter(f => f.endsWith('.gltf')).sort()) {
    const bytes = await readFile(path.join(root, family, 'glTF', file));
    const g = JSON.parse(bytes.toString());
    models.push({ file: `${family}/glTF/${file}`, bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      generator: g.asset.generator, meshes: g.meshes?.length ?? 0,
      primitives: g.meshes?.reduce((n, m) => n + m.primitives.length, 0) ?? 0,
      skins: g.skins?.length ?? 0, jointsPerSkin: g.skins?.map(s => s.joints.length) ?? [],
      clips: g.animations?.map(a => ({ name: a.name, channels: a.channels.length,
        durationSeconds: Math.max(...a.samplers.map(s => g.accessors[s.input].max?.[0] ?? 0)) })) ?? [],
      images: g.images?.map(i => i.uri?.startsWith('data:') ? 'embedded' : i.uri) ?? [],
      engineVerified: false, selected: false });
  }
}
await writeFile('plan/evidence/cp08-archive-inventory.json', JSON.stringify({
  inspectedAt: '2026-11-11', source: 'https://quaternius.com/packs/ultimatemonsters.html',
  status: 'REJECTED_ART_DIRECTION_NOT_ENGINE_VERIFIED', models,
}, null, 2) + '\n');
console.log(`Inspected ${models.length} actual glTF files; none selected or engine-verified.`);
