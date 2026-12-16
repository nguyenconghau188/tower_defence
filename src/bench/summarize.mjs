// Offline recomputation from raw samples; never edits the samples.
import { readFile, writeFile } from 'node:fs/promises';
const outArg = process.argv.slice(2).find(a => a.startsWith('--out='));
const dir = outArg ? outArg.slice(6) : process.env.CP09_OUT ?? 'plan/evidence/cp09-opt';
const rows = [], envelopes = {};
const m2 = process.argv.includes('--m2');
for (const speed of [1,2]) for (const trial of [1,2,3]) {
  const raw = JSON.parse(await readFile(`${dir}/${speed}x-${trial}.json`, 'utf8'));
  const frames = raw.samples.map(s => s[1]).sort((a,b) => a-b);
  const costs = raw.samples.filter(s => s[2] > 0).map(s => s[3]/s[2]).sort((a,b) => a-b);
  const p = (a,q) => a[Math.ceil(a.length*q)-1];
  const sum = a => a.reduce((n,v) => n+v,0);
  rows.push({ speed, trial, frames: frames.length, elapsedMs: raw.elapsedMs,
    workloadCensusPass: raw.census.length >= 50 && raw.census.every(c => c.enemies >= 100 && c.rigs >= 100 && c.tanks >= 20 && c.skeletons >= 100 && c.bones >= 3200) && raw.census.some(c => c.shells > 0) && raw.census.some(c => c.explosions > 0),
    meanFPS: 1000 * frames.length / sum(frames), p50Ms: p(frames,.5), p95Ms: p(frames,.95), p99Ms: p(frames,.99), maxMs: frames.at(-1),
    spikesOver100ms: frames.filter(t => t>100).length, simSteps: sum(raw.samples.map(s => s[2])),
    meanSimMsPerStep: sum(raw.samples.map(s => s[3])) / sum(raw.samples.map(s => s[2])),
    p95FrameBatchedMsPerStep: p(costs,.95),
    over100msSamples: raw.samples.filter(s => s[1]>100),
    m2WorkloadPass: !m2 || raw.census.every(c => c.enemies >= 130 && c.tanks >= 41 && c.enemyTypes?.length === 7 && new Set(c.towerVariants).size === 21 && c.slow > 0 && c.burn > 0)
      && ['gatling', 'tank', 'missile', 'pulse', 'rail', 'flame', 'laser'].every(role => raw.census.some(c => c.weaponEffects?.some(name => name.startsWith(`fx-${role}-`)))),
    thresholdPass: 1000 * frames.length / sum(frames) >= 58 && p(frames,.95)<=20 && p(frames,.99)<=33.3 && frames.filter(t => t > 100).length < 2 });
  for (const census of raw.census) for (const [key,value] of Object.entries(census)) {
    if (key === 'atMs' || typeof value !== 'number') continue;
    envelopes[key] ??= { min: value, max: value };
    envelopes[key].min = Math.min(envelopes[key].min,value);
    envelopes[key].max = Math.max(envelopes[key].max,value);
  }
}
await writeFile(`${dir}/analysis.json`, JSON.stringify({ rows, envelopes },null,2));
console.log(JSON.stringify({ rows, envelopes },null,2));
