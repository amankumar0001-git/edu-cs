// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { build } from 'vite';
import { catalogPlugin } from './catalogPlugin';
import catalog from './catalog.json?raw';

// Exercise Vite itself so a change that silently inlines every subject is caught
// even if the resulting lessons still match the source data.
function bundle(input: string) {
  return build({
    configFile: false,
    envFile: false,
    publicDir: false,
    logLevel: 'silent',
    plugins: [catalogPlugin()],
    build: {
      write: false,
      minify: false,
      rollupOptions: { input, preserveEntrySignatures: 'strict' },
    },
  });
}

describe('Production catalog modules', () => {
  it('emits one dynamic import per subject and keeps lessons out of the index', async () => {
    const result = await bundle('virtual:lattice-catalog');
    if (!('output' in result)) throw new Error('Expected a single build output');
    const chunks = result.output.filter(item => item.type === 'chunk');
    const index = chunks.find(chunk => chunk.isEntry);
    const subjects = chunks.filter(chunk => chunk.isDynamicEntry);
    const slugs = Object.keys(JSON.parse(catalog).subjects);
    expect(subjects.map(chunk => chunk.facadeModuleId).sort()).toEqual(
      slugs.map(slug => '\0virtual:lattice-subject/' + slug).sort(),
    );
    expect(index?.dynamicImports.slice().sort()).toEqual(subjects.map(chunk => chunk.fileName).sort());
    expect(index?.moduleIds).not.toContainEqual(expect.stringContaining('lattice-subject/'));
  });

  it('rejects inherited properties as subject names at build time', async () => {
    await expect(bundle('virtual:lattice-subject/constructor')).rejects.toThrow('Unknown bundled subject');
  });
});
