import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Shield, Search, Pencil, RefreshCcw } from 'lucide-react';
import { fetchAdminSubjects } from '../../api';
import type { AdminSubjectRow } from '../../admin/types';
import { usePageTitle } from '../../hooks/usePageTitle';

export const AdminSubjectsPage: React.FC = () => {
  usePageTitle('Admin · Content');
  const [rows, setRows] = useState<AdminSubjectRow[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');

  const load = () => {
    setRows(null);
    setError(false);
    fetchAdminSubjects()
      .then(setRows)
      .catch(() => setError(true));
  };

  useEffect(load, []);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.title.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q));
  }, [rows, query]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:px-12">
      <header className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-accent/20 shadow-card">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Content admin</h1>
          <p className="text-sm text-ink-muted">Edit a subject's chapters, topics, and resources — no redeploy.</p>
        </div>
      </header>

      <div className="mt-6 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subjects…"
            aria-label="Search subjects"
            className="h-10 w-full rounded-xl border border-subtle bg-card pl-9 pr-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle hover:border-strong focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
        </div>
        <button
          type="button"
          onClick={load}
          aria-label="Refresh"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-subtle bg-card text-ink-muted shadow-card transition-colors hover:border-accent/40 hover:text-accent"
        >
          <RefreshCcw className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4">
        {error && (
          <p className="rounded-2xl border border-subtle bg-card px-4 py-10 text-center text-sm text-ink-muted shadow-card">
            Couldn't load subjects.{' '}
            <button type="button" onClick={load} className="font-semibold text-accent hover:underline">
              Retry
            </button>
          </p>
        )}
        {!error && !rows && (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        )}
        {rows && (
          <div className="divide-y divide-subtle overflow-hidden rounded-2xl border border-subtle bg-card shadow-card">
            {filtered.map((s) => (
              <Link
                key={s.slug}
                to={`/app/admin/subjects/${s.slug}`}
                className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{s.title}</p>
                  <p className="font-mono text-[11px] text-ink-subtle">
                    {s.slug} · {s.chapters} chapters · {s.topics} topics · v{s.contentVersion}
                  </p>
                </div>
                <Pencil className="h-4 w-4 shrink-0 text-ink-subtle transition-colors group-hover:text-accent" />
              </Link>
            ))}
            {filtered.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-ink-subtle">
                {query.trim() ? `No subjects match "${query}".` : 'No subjects yet.'}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
