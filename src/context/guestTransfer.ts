import type { ProgressSnapshot } from './AppDataContext';
import { fetchSubjectDetail, fetchTracks } from '../curriculum/api';
import { topicKey } from '../curriculum/progress';
import { clearProgressCache, progressScope, writeProgressValue } from '../hooks/usePersistentState';

// The public snapshot and an edited server catalog can assign different numeric
// IDs to the same material. Resolve the natural keys before creating an account.
export async function prepareGuestTransfer(progress: ProgressSnapshot, shared: boolean) {
  const keys = new Set([
    ...Object.keys(progress.topicStatus),
    ...progress.weakTopicIds,
    ...Object.keys(progress.srMeta),
    ...Object.keys(progress.quizScores).filter((key) => key.startsWith('topic:')),
  ]);
  const mapping = new Map<string, string>();
  if (keys.size) {
    const tracks = await fetchTracks(true);
    const touched = tracks.flatMap((t) => t.subjects).filter((s) =>
      s.topicIds.some((id) => keys.has(topicKey(id))),
    );
    for (const { slug } of touched) {
      const [local, server] = await Promise.all([fetchSubjectDetail(slug, true), fetchSubjectDetail(slug)]);
      for (const chapter of local.chapters) {
        const matches = server.chapters.filter((ch) => ch.title === chapter.title);
        if (matches.length !== 1) continue;
        for (const topic of chapter.topics) {
          const key = topicKey(topic.id);
          if (!keys.has(key)) continue;
          const candidates = matches[0].topics.filter((t) => t.title === topic.title);
          if (candidates.length === 1) mapping.set(key, topicKey(candidates[0].id));
        }
      }
    }
    if (mapping.size !== keys.size || new Set(mapping.values()).size !== keys.size) {
      throw new Error('Cannot match the saved lessons to this curriculum.');
    }
  }
  const convert = (key: string) => mapping.get(key) ?? key;
  const remap = (values: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(values).map(([key, value]) => [convert(key), value]));

  // Only called for a successful, explicitly requested guest registration.
  return (id: number) => {
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Missing student account');
    const scope = progressScope(id, shared);
    const data = {
      profile: progress.profile,
      'topic-status': remap(progress.topicStatus),
      weak: progress.weakTopicIds.map(convert),
      notes: progress.notes,
      quiz: remap(progress.quizScores),
      'sr-meta': remap(progress.srMeta),
      projects: progress.projects,
      activity: progress.activityLog,
      'last-subject': progress.lastSubjectId,
      pending: true,
    };
    const writes = Object.entries(data).map(([key, value]) => writeProgressValue(scope, key, value));
    if (writes.every(Boolean)) clearProgressCache(0, shared);
  };
}
