import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchGraph, fetchSubjectDetail, fetchTracks } from './api';
import rawCatalog from './catalog.json?raw';

describe('Bundled guest curriculum', () => {
  const source = JSON.parse(rawCatalog);
  beforeEach(() => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads the complete graph and track summaries without calling the API', async () => {
    const tracks = await fetchTracks(true);
    expect(tracks).toEqual(source.tracks);
    expect(await fetchGraph(true)).toEqual(source.graph);
    expect(tracks.flatMap(t => t.subjects.map(s => s.slug))).toEqual(Object.keys(source.subjects));
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(Object.keys(source.subjects))('matches the original lessons and progress IDs for %s', async slug => {
    expect(await fetchSubjectDetail(slug, true)).toEqual(source.subjects[slug]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects invalid paths and unknown subjects before importing a lesson', async () => {
    await expect(fetchSubjectDetail('../dsa', true)).rejects.toThrow('Invalid subject');
    await expect(fetchSubjectDetail('constructor', true)).rejects.toThrow('Unknown subject');
  });
});
