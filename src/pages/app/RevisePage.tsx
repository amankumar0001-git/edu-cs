import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useCurriculum, useProgress, useProgressActions } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { fetchSubjectDetail } from '../../curriculum/api';
import { topicKey } from '../../curriculum/progress';
import { dueTopicKeys } from '../../curriculum/spacedRepetition';
import { RevisionSession, type ReviewCard } from '../../curriculum/RevisionSession';
import { usePageTitle } from '../../hooks/usePageTitle';
import { EmptyState } from '../../ui';
import { EMPTY_STATES } from '../../content/voice';

const SESSION_CAP = 20;

type LoadState = 'building' | 'ready' | 'empty' | 'failed';

export const RevisePage: React.FC = () => {
  usePageTitle('Revise');
  const navigate = useNavigate();
  const { bySlug, tracks } = useCurriculum();
  const { isLocalGuest } = useAuth();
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
        slugs.map((slug) => fetchSubjectDetail(slug, isLocalGuest).catch(() => null)),
      );
      if (cancelled) return;
      if (details.every((subject) => !subject)) {
        setState('failed');
        return;
      }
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
  }, [tracks, bySlug, weakTopicIds, srMeta, state, isLocalGuest]);

  return (
    <div className="w-full py-0">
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
        {state === 'failed' && (
          <div role="alert" className="text-sm text-ink-muted">
            The lessons could not load. Your review list is still here.{' '}
            <button type="button" className="font-semibold text-accent" onClick={() => setState('building')}>Retry</button>
          </div>
        )}
        {state === 'building' && (
          <div className="flex flex-col items-center gap-3 py-16 text-ink-muted">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-sm">Building your revision session…</p>
          </div>
        )}

        {state === 'empty' && (
          <EmptyState
            tone="emerald"
            icon={<CheckCircle2 className="h-6 w-6" />}
            heading={EMPTY_STATES.revise.heading}
            body={EMPTY_STATES.revise.body}
            cta={{ label: EMPTY_STATES.revise.cta, to: '/app/curriculum' }}
          />
        )}

        {state === 'ready' && (
          <RevisionSession queue={queue} onGrade={gradeReview} onDone={() => navigate('/app/dashboard')} />
        )}
      </div>
    </div>
  );
};
