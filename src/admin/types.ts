export type AdminSubjectRow = {
  id: number;
  slug: string;
  title: string;
  contentVersion: number;
  chapters: number;
  topics: number;
};

// A client-only stable key for newly-added rows (server rows key off their `id`).
// Kept out of the DB shape; the server's CamelModel ignores it on PUT.
let _tempCounter = 0;
const tempKey = (): string => `tmp-${(_tempCounter += 1)}`;

type Keyed = { id?: number; _key?: string };

/** Stable React key for an editor row: the DB id once it exists, else the
 *  client temp key. Never derived from array index (which shifts on remove/reorder
 *  and misattributes a sibling's local UI state). */
export const keyOf = (item: Keyed): string => (item.id != null ? `db-${item.id}` : item._key ?? tempKey());

export type ResourceContent = {
  id?: number; // present when read from the server; absent for a newly added row
  _key?: string;
  name: string;
  url?: string | null;
  type: string;
};

export type SubtopicContent = {
  id?: number;
  _key?: string;
  title: string;
  notes?: string | null;
};

export type TopicContent = {
  id?: number;
  _key?: string;
  title: string;
  importance: string;
  notes?: string | null;
  subtopics: SubtopicContent[];
  resources: ResourceContent[];
};

export type ChapterContent = {
  id?: number;
  _key?: string;
  title: string;
  summary?: string | null;
  topics: TopicContent[];
};

/** A subject's editable content — the exact shape GET/PUT
 *  /admin/subjects/:slug/content read and write. */
export type SubjectContent = {
  contentVersion: number;
  description?: string | null;
  textbooks: string[];
  concepts: string[];
  outcomes: string[];
  prerequisitesNote: string[];
  practiceFocus: string[];
  pitfalls: string[];
  projectIdeas: string[];
  aiWorldConnection: string[];
  resources: ResourceContent[];
  chapters: ChapterContent[];
};

export const RESOURCE_TYPES = ['book', 'course', 'practice', 'video'] as const;
export const IMPORTANCE_LEVELS = ['high', 'medium', 'low'] as const;

export const emptyResource = (): ResourceContent => ({ _key: tempKey(), name: '', url: '', type: 'course' });
export const emptySubtopic = (): SubtopicContent => ({ _key: tempKey(), title: '', notes: '' });
export const emptyTopic = (): TopicContent => ({
  _key: tempKey(),
  title: '',
  importance: 'medium',
  notes: '',
  subtopics: [],
  resources: [],
});
export const emptyChapter = (): ChapterContent => ({ _key: tempKey(), title: '', summary: '', topics: [] });
