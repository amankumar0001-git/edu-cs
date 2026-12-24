import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import type { CurriculumGraph, SubjectDetail, Track } from './types';

const index = 'virtual:lattice-catalog';
const subject = 'virtual:lattice-subject/';
const file = fileURLToPath(new URL('./catalog.json', import.meta.url));
type Catalog = { tracks: Track[]; graph: CurriculumGraph; subjects: Record<string, SubjectDetail> };

// Keep lesson data out of the JS parser's object-literal syntax tree.
const json = (value: unknown) => `JSON.parse(${JSON.stringify(JSON.stringify(value))})`;

// Keep one source snapshot. Literal import paths let Vite hash each lesson set
// separately and include every chunk in the existing offline precache.
export function catalogPlugin(): Plugin {
  let snapshot: Catalog | undefined;
  return {
    name: 'lattice-catalog',
    resolveId(id) {
      if (id === index || id.startsWith(subject)) return '\0' + id;
    },
    watchChange() {
      snapshot = undefined;
    },
    load(id) {
      if (id !== '\0' + index && !id.startsWith('\0' + subject)) return;
      this.addWatchFile(file);
      const { tracks, graph, subjects } = snapshot ??= JSON.parse(readFileSync(file, 'utf8')) as Catalog;
      if (id === '\0' + index) {
        const loaders = Object.keys(subjects).map(slug =>
          `[${JSON.stringify(slug)}, () => import(${JSON.stringify(subject + slug)}).then(m => m.default)]`,
        );
        return `
          export const tracks = ${json(tracks)};
          export const graph = ${json(graph)};
          export const loadSubject = new Map([${loaders.join(',')}]);
        `;
      }
      const slug = id.slice(subject.length + 1);
      if (!Object.hasOwn(subjects, slug)) this.error('Unknown bundled subject');
      return `export default ${json(subjects[slug])};`;
    },
  };
}
