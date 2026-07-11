import type { CurriculumGraph } from './types';

export type GraphNodePos = {
  slug: string;
  title: string;
  trackSlug: string;
  kind: string;
  x: number;
  y: number;
  col: number;
};

export type GraphEdgePath = {
  from: string; // dependent subject
  to: string; // prerequisite subject
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type GraphLayout = {
  nodes: GraphNodePos[];
  edges: GraphEdgePath[];
  width: number;
  height: number;
};

export const NODE_W = 176;
export const NODE_H = 56;
const COL_W = 232;
const ROW_H = 84;
const PAD = 32;

/**
 * Deterministic layered DAG layout. Each subject's column = the longest chain of
 * prerequisites behind it (a Hasse-style ranking: prerequisites always sit to the
 * left of what they unlock). Rows preserve the server's node order for stability.
 * Pure — no dependency on a graph library. Cycle-guarded (defensive; the data is a DAG).
 *
 * Edge direction: graph edges are { fromSlug: dependent, toSlug: prerequisite }.
 */
export const layoutGraph = (graph: CurriculumGraph): GraphLayout => {
  const nodes = graph.nodes;
  const known = new Set(nodes.map((n) => n.slug));

  // prereqs[slug] = the slugs this subject depends on.
  const prereqs = new Map<string, string[]>();
  nodes.forEach((n) => prereqs.set(n.slug, []));
  graph.edges.forEach((e) => {
    if (known.has(e.fromSlug) && known.has(e.toSlug)) prereqs.get(e.fromSlug)!.push(e.toSlug);
  });

  const rank = new Map<string, number>();
  const visiting = new Set<string>();
  const computeRank = (slug: string): number => {
    const cached = rank.get(slug);
    if (cached !== undefined) return cached;
    if (visiting.has(slug)) return 0; // cycle guard
    visiting.add(slug);
    const pres = prereqs.get(slug) ?? [];
    const r = pres.length ? Math.max(...pres.map(computeRank)) + 1 : 0;
    visiting.delete(slug);
    rank.set(slug, r);
    return r;
  };
  nodes.forEach((n) => computeRank(n.slug));

  // Bucket by column, preserving input order for row assignment.
  const cols = new Map<number, string[]>();
  nodes.forEach((n) => {
    const c = rank.get(n.slug) ?? 0;
    (cols.get(c) ?? cols.set(c, []).get(c)!).push(n.slug);
  });

  const pos = new Map<string, { x: number; y: number; col: number }>();
  cols.forEach((slugs, col) => {
    slugs.forEach((slug, row) => {
      pos.set(slug, { col, x: PAD + col * COL_W, y: PAD + row * ROW_H });
    });
  });

  const nodePositions: GraphNodePos[] = nodes.map((n) => {
    const p = pos.get(n.slug)!;
    return { slug: n.slug, title: n.title, trackSlug: n.trackSlug, kind: n.kind, x: p.x, y: p.y, col: p.col };
  });

  const edgePaths: GraphEdgePath[] = graph.edges
    .filter((e) => pos.has(e.fromSlug) && pos.has(e.toSlug))
    .map((e) => {
      const from = pos.get(e.fromSlug)!; // dependent (right)
      const to = pos.get(e.toSlug)!; // prerequisite (left)
      return {
        from: e.fromSlug,
        to: e.toSlug,
        x1: to.x + NODE_W,
        y1: to.y + NODE_H / 2,
        x2: from.x,
        y2: from.y + NODE_H / 2,
      };
    });

  const numCols = cols.size ? Math.max(...cols.keys()) + 1 : 1;
  const maxRows = Math.max(1, ...[...cols.values()].map((c) => c.length));
  return {
    nodes: nodePositions,
    edges: edgePaths,
    width: PAD * 2 + numCols * COL_W,
    height: PAD * 2 + maxRows * ROW_H,
  };
};
