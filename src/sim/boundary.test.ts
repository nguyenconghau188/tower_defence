import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('headless sim dependency boundary', () => {
  it('has only internal production imports and no browser, timers or hidden randomness', () => {
    const root = fileURLToPath(new URL('.', import.meta.url));
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter(file => file.endsWith('.ts') && !file.endsWith('.test.ts'));
    expect(files.length).toBeGreaterThanOrEqual(4);
    for (const file of files) {
      const source = readFileSync(`${root}/${file}`, 'utf8');
      expect(source, file).not.toMatch(/\b(?:window|document|requestAnimationFrame|setTimeout|setInterval|Date|performance)\b|Math\.random|@babylonjs/);
      for (const match of source.matchAll(/(?:from\s*|import\s*\()\s*['"]([^'"]+)['"]/g)) {
        expect(match[1], file).toMatch(/^\.{1,2}\//);
        const dependency = relative(root, resolve(dirname(resolve(root, file)), match[1]));
        expect(dependency.startsWith('..') || isAbsolute(dependency), file).toBe(false);
      }
    }
  });
});
