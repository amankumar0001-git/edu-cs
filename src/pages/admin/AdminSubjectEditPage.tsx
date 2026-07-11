import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Save, CheckCircle2, AlertTriangle } from 'lucide-react';
import { ApiError, fetchAdminSubjectContent, saveAdminSubjectContent } from '../../api';
import type { SubjectContent } from '../../admin/types';
import { validateContent } from '../../admin/validation';
import { ContentEditor } from '../../admin/ContentEditor';
import { usePageTitle } from '../../hooks/usePageTitle';

type LoadState = 'loading' | 'ready' | 'not-found' | 'error';
type SaveState = 'idle' | 'saving' | 'saved' | 'conflict' | 'error';

export const AdminSubjectEditPage: React.FC = () => {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  usePageTitle(`Admin · ${slug}`);

  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [content, setContent] = useState<SubjectContent | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const savingRef = useRef(false); // in-flight guard, independent of saveState

  useEffect(() => {
    let active = true;
    setLoadState('loading');
    fetchAdminSubjectContent(slug)
      .then((c) => {
        if (!active) return;
        setContent(c);
        setDirty(false);
        setLoadState('ready');
      })
      .catch((err) => {
        if (!active) return;
        setLoadState(err instanceof ApiError && err.status === 404 ? 'not-found' : 'error');
      });
    return () => {
      active = false;
    };
  }, [slug]);

  // Warn on a hard navigation away (tab close / refresh) with unsaved edits.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const errors = useMemo(() => (content ? validateContent(content) : []), [content]);

  // Latest content, so `save` can detect an edit that lands mid-flight without a
  // stale closure. Updated every render (React flushes handleChange's setState
  // before an awaited continuation resumes, so this is current when save reads it).
  const contentRef = useRef(content);
  contentRef.current = content;

  const handleChange = (next: SubjectContent) => {
    setContent(next);
    setDirty(true);
    // Don't disturb a 'saving' badge mid-flight; otherwise clear stale save status.
    setSaveState((s) => (s === 'saving' ? s : 'idle'));
  };

  const save = async () => {
    if (!content || savingRef.current || errors.length > 0) return;
    savingRef.current = true;
    const sent = content; // exact object sent; controlled edits create new objects
    setSaveState('saving');
    try {
      await saveAdminSubjectContent(slug, sent, sent.contentVersion);
      // Re-fetch so new rows pick up real ids + the bumped version. Tolerate a
      // refetch failure (the PUT already succeeded) rather than reporting "failed".
      const fresh = await fetchAdminSubjectContent(slug).catch(() => null);
      const stillClean = contentRef.current === sent; // no edit landed during save
      if (stillClean && fresh) setContent(fresh);
      setDirty(!stillClean); // keep a mid-flight edit as unsaved; else clean
      setSaveState('saved');
    } catch (err) {
      setSaveState(err instanceof ApiError && err.status === 409 ? 'conflict' : 'error');
    } finally {
      savingRef.current = false;
    }
  };

  const reload = () => {
    setSaveState('idle');
    setDirty(false);
    fetchAdminSubjectContent(slug)
      .then((c) => setContent(c))
      .catch(() => setSaveState('error'));
  };

  const blockSave = !dirty || saveState === 'saving' || errors.length > 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 md:px-12">
      <div className="flex items-center justify-between gap-3">
        <Link to="/app/admin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted transition-colors hover:text-accent">
          <ArrowLeft className="h-4 w-4" /> All subjects
        </Link>
        {loadState === 'ready' && (
          <div className="flex items-center gap-3">
            {saveState === 'saved' && content && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Saved · v{content.contentVersion}
              </span>
            )}
            {saveState === 'error' && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">Save failed — try again</span>
            )}
            <button
              type="button"
              onClick={save}
              disabled={blockSave}
              className="inline-flex items-center gap-2 rounded-xl bg-contrast px-4 py-2 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow disabled:opacity-40 disabled:shadow-none"
            >
              {saveState === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {dirty ? 'Save changes' : 'Saved'}
            </button>
          </div>
        )}
      </div>

      <h1 className="mt-4 font-mono text-2xl font-semibold tracking-tight text-ink">{slug}</h1>

      {loadState === 'ready' && saveState === 'conflict' && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <span className="inline-flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" /> This subject was edited elsewhere. Reload to get the latest, then reapply your change.
          </span>
          <button type="button" onClick={reload} className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white shadow-card transition-colors hover:bg-amber-600">
            Reload
          </button>
        </div>
      )}

      {loadState === 'ready' && errors.length > 0 && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <p className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4" /> Fix before saving:
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-6">
            {errors.slice(0, 8).map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6">
        {loadState === 'loading' && (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-accent" />
          </div>
        )}
        {loadState === 'not-found' && (
          <p className="rounded-2xl border border-subtle bg-card px-4 py-10 text-center text-sm text-ink-muted">
            No subject with slug "{slug}".
          </p>
        )}
        {loadState === 'error' && (
          <p className="rounded-2xl border border-subtle bg-card px-4 py-10 text-center text-sm text-ink-muted">
            Couldn't load this subject's content.{' '}
            <button type="button" onClick={() => navigate(0)} className="font-bold text-accent hover:underline">
              Retry
            </button>
          </p>
        )}
        {loadState === 'ready' && content && <ContentEditor content={content} onChange={handleChange} />}
      </div>
    </div>
  );
};
