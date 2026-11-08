import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Check, Minus, Plus, Maximize2 } from 'lucide-react';
import type { CurriculumGraph, SubjectSummary } from './types';
import { layoutGraph, NODE_W, NODE_H, type GraphNodePos } from './graphLayout';
import { isSubjectComplete, prereqsMet, subjectProgress } from './progress';

type NodeState = 'locked' | 'available' | 'in-progress' | 'complete';

const nodeStateOf = (
  node: GraphNodePos,
  bySlug: Map<string, SubjectSummary>,
  completed: Set<string>,
): NodeState => {
  const subject = bySlug.get(node.slug);
  if (!subject) return 'available';
  if (isSubjectComplete(subject.topicIds, completed)) return 'complete';
  if (!prereqsMet(subject, bySlug, completed)) return 'locked';
  return subjectProgress(subject.topicIds, completed).started ? 'in-progress' : 'available';
};

const STATE_STYLE: Record<NodeState, string> = {
  complete: 'border-emerald-400 dark:border-emerald-500/50 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-200',
  'in-progress': 'border-accent bg-accent-soft text-accent-soft-fg',
  available: 'border-subtle bg-card text-ink hover:border-accent/50',
  locked: 'border-subtle bg-muted text-ink-subtle',
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export const DependencyGraph: React.FC<{
  graph: CurriculumGraph;
  bySlug: Map<string, SubjectSummary>;
  completed: Set<string>;
  onOpenSubject: (slug: string) => void;
}> = ({ graph, bySlug, completed, onOpenSubject }) => {
  const layout = useMemo(() => layoutGraph(graph), [graph]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const fitted = useRef(false);

  // Fit the graph to the container on first measure.
  useEffect(() => {
    if (fitted.current) return;
    const el = containerRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    if (!width) return;
    const k = clamp(Math.min(width / layout.width, height / layout.height, 1), 0.4, 1);
    setView({ x: (width - layout.width * k) / 2, y: 16, k });
    fitted.current = true;
  }, [layout.width, layout.height]);

  const zoomBy = useCallback((factor: number) => {
    const el = containerRef.current;
    const cx = el ? el.clientWidth / 2 : 0;
    const cy = el ? el.clientHeight / 2 : 0;
    setView((v) => {
      const k = clamp(v.k * factor, 0.4, 2.2);
      const ratio = k / v.k;
      return { k, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio };
    });
  }, []);

  // React's onWheel binds a PASSIVE listener, so preventDefault() there is a no-op
  // and the page would scroll while zooming. Attach natively with passive:false.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      setView((v) => {
        const k = clamp(v.k * (e.deltaY < 0 ? 1.1 : 0.9), 0.4, 2.2);
        const ratio = k / v.k;
        return { k, x: px - (px - v.x) * ratio, y: py - (py - v.y) * ratio };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    // Don't start a pan when grabbing a node button.
    if ((e.target as HTMLElement).closest('button')) return;
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setView((v) => ({ ...v, x: drag.current!.vx + (e.clientX - drag.current!.x), y: drag.current!.vy + (e.clientY - drag.current!.y) }));
  };
  const endDrag = () => {
    drag.current = null;
  };

  const resetView = () => {
    fitted.current = false;
    const el = containerRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const k = clamp(Math.min(width / layout.width, height / layout.height, 1), 0.4, 1);
    setView({ x: (width - layout.width * k) / 2, y: 16, k });
  };

  return (
    <div
      className="relative h-[70vh] max-h-[620px] overflow-hidden rounded-2xl border border-subtle bg-surface shadow-card"
      style={{
        backgroundImage: 'radial-gradient(circle at 1px 1px, var(--grid-dot) 1px, transparent 0)',
        backgroundSize: '24px 24px',
      }}
    >
      <div className="absolute right-3 top-3 z-10 flex gap-1.5">
        {[
          { icon: <Plus className="h-4 w-4" />, label: 'Zoom in', onClick: () => zoomBy(1.2) },
          { icon: <Minus className="h-4 w-4" />, label: 'Zoom out', onClick: () => zoomBy(1 / 1.2) },
          { icon: <Maximize2 className="h-4 w-4" />, label: 'Fit to view', onClick: resetView },
        ].map((b) => (
          <button
            key={b.label}
            type="button"
            onClick={b.onClick}
            aria-label={b.label}
            className="grid h-8 w-8 place-items-center rounded-xl border border-subtle bg-card/90 text-ink-muted shadow-card backdrop-blur transition-colors hover:border-accent/40 hover:text-accent"
          >
            {b.icon}
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
      >
        <svg width="100%" height="100%" role="img" aria-label="Subject prerequisite dependency graph">
          <defs>
            <marker id="dg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="currentColor" className="text-ink-subtle/40" />
            </marker>
          </defs>
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {layout.edges.map((e, i) => (
              <line
                key={`${e.from}-${e.to}-${i}`}
                x1={e.x1}
                y1={e.y1}
                x2={e.x2}
                y2={e.y2}
                stroke="currentColor"
                strokeWidth={1.5}
                markerEnd="url(#dg-arrow)"
                className="text-ink-subtle/30"
              />
            ))}
            {layout.nodes.map((n) => {
              const state = nodeStateOf(n, bySlug, completed);
              return (
                <foreignObject key={n.slug} x={n.x} y={n.y} width={NODE_W} height={NODE_H}>
                  <button
                    type="button"
                    onClick={() => onOpenSubject(n.slug)}
                    title={`${n.title}${state === 'locked' ? ' (prerequisites not met)' : ''}`}
                    className={`flex h-full w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold shadow-card transition-colors ${STATE_STYLE[state]}`}
                  >
                    {state === 'complete' ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : state === 'locked' ? (
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                    ) : null}
                    <span className="line-clamp-2 leading-tight">{n.title}</span>
                  </button>
                </foreignObject>
              );
            })}
          </g>
        </svg>
      </div>

      <p className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-subtle bg-card/70 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle backdrop-blur">
        Scroll to zoom · drag to pan · arrows point to what a subject unlocks
      </p>
    </div>
  );
};
