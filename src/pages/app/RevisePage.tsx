import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useCurriculum, useProgress, useProgressActions } from '../../context/AppDataContext';
import { fetchSubjectDetail } from '../../curriculum/api';
import { topicKey } from '../../curriculum/progress';
import { dueTopicKeys } from '../../curriculum/spacedRepetition';
import { RevisionSession, type ReviewCard } from '../../curriculum/RevisionSession';
import { usePageTitle } from '../../hooks/usePageTitle';

const SESSION_CAP = 20;

type LoadState = 'building' | 'ready' | 'empty';

export const RevisePage: React.FC = () => {
  usePageTitle('Revise');
  const navigate = useNavigate();
  const { bySlug, tracks } = useCurriculum();
  const { weakTopicIds, srMeta } = useProgress();
  const { gradeReview } = useProgressActions();

  const [state, setState] = useState<LoadState>('building');
  const [queue, setQueue] = useState<ReviewCard[]>([]);

  useEffect(() => {
    // Wait for the curriculum before resolving topic ids.
    if (!tracks.length) return undefined;
    // Freeze once a session is ready, so grading (which mutates weak/srMeta) can't
    // reshuffle the current card. Until then, rebuild as inputs settle — hydrate can
    // resolve AFTER tracks, and the old once-only guard would strand the page on
    // "Building…" when that happened (the in-flight build got cancelled, never re-run).
    if (state === 'ready') return undefined;

    let cancelled = false;
    (async () => {
      // topicId -> subject, built from the summaries' topicIds.
      const topicToSlug = new Map<number, string>();
      bySlug.forEach((subject, slug) => subject.topicIds.forEach((id) => topicToSlug.set(id, slug)));

      // Weak first, then spaced-repetition due, de-duplicated.
      const weakKeys = weakTopicIds;
      const dueKeys = dueTopicKeys(srMeta, new Date());
      const orderedKeys = [...weakKeys, ...dueKeys.filter((k) => !weakKeys.includes(k))];

      const weakSet = new Set(weakKeys);
      const ids = orderedKeys
        .map((k) => Number(k.split(':')[1]))
        .filter((id) => Number.isFinite(id) && topicToSlug.has(id))
        .slice(0, SESSION_CAP);

      if (!ids.length) {
        if (!cancelled) setState('empty');
        return;
      }

      // Fetch each needed subject's detail once for topic titles + notes.
      const slugs = Array.from(new Set(ids.map((id) => topicToSlug.get(id)!)));
      const details = await Promise.all(
        slugs.map((slug) => fetchSubjectDetail(slug).catch(() => null)),
      );
      if (cancelled) return;
      const topicInfo = new Map<number, { title: string; notes?: string | null }>();
      const subjectTitle = new Map<string, string>();
      details.forEach((detail) => {
        if (!detail) return;
        subjectTitle.set(detail.slug, detail.title);
        detail.chapters.forEach((ch) =>
          ch.topics.forEach((t) => topicInfo.set(t.id, { title: t.title, notes: t.notes })),
        );
      });

      const cards: ReviewCard[] = ids
        .map((id) => {
          const slug = topicToSlug.get(id)!;
          const info = topicInfo.get(id);
          if (!info) return null;
          return {
            id,
            title: info.title,
            notes: info.notes ?? null,
            subjectSlug: slug,
            subjectTitle: subjectTitle.get(slug) ?? bySlug.get(slug)?.title ?? slug,
            isWeak: weakSet.has(topicKey(id)),
          };
        })
        .filter((c): c is ReviewCard => c !== null);

      if (cancelled) return;
      setQueue(cards);
      setState(cards.length ? 'ready' : 'empty');
    })();

    return () => {
      cancelled = true;
    };
  }, [tracks, bySlug, weakTopicIds, srMeta, state]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 md:px-12">
      <header className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-accent/20 shadow-card">
          <RotateCcw className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Revision</h1>
          <p className="text-sm text-ink-muted">Weak areas and due topics first — spaced for retention.</p>
        </div>
      </header>

      <div className="mt-8">
        {state === 'building' && (
          <div className="flex flex-col items-center gap-3 py-16 text-ink-muted">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-sm">Building your revision session…</p>
          </div>
        )}

        {state === 'empty' && (
          <div className="rounded-3xl border border-dashed border-strong bg-card px-6 py-14 text-center shadow-card">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-500 ring-1 ring-emerald-500/20 dark:bg-emerald-500/10">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <p className="mt-3 font-display text-lg font-semibold text-ink">Nothing due right now</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
              Flag topics as <span className="font-semibold text-ink">weak</span> in a subject, or take a quiz — they'll
              show up here for spaced review.
            </p>
            <Link
              to="/app/curriculum"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-contrast px-5 py-2.5 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow"
            >
              Browse subjects
            </Link>
          </div>
        )}

        {state === 'ready' && (
          <RevisionSession queue={queue} onGrade={gradeReview} onDone={() => navigate('/app/dashboard')} />
        )}
      </div>
    </div>
  );
};
