import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchCurriculum } from './api';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

afterEach(() => {
  fetchMock.mockReset();
});

describe('searchCurriculum', () => {
  it('queries the public search route and unwraps the results array', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        query: 'operating sys',
        total: 1,
        results: [
          {
            slug: 'operating-systems',
            title: 'Operating Systems',
            track_slug: 'core-cs',
            rank: 0.42,
            excerpt: 'an <mark>OS</mark> introduction',
          },
        ],
      }),
    });

    const hits = await searchCurriculum('operating sys', 8);

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain('/search?q=operating+sys&limit=8');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.slug).toBe('operating-systems');
    expect(hits[0]?.excerpt).toBe('an <mark>OS</mark> introduction');
  });

  it('throws on a non-OK response so the palette can fall back to local filtering', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503 });
    await expect(searchCurriculum('db', 5)).rejects.toThrow('API error 503');
  });
});
