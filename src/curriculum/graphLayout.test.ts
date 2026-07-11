import { describe, it, expect } from 'vitest';
import { layoutGraph } from './graphLayout';
import type { CurriculumGraph, GraphNode } from './types';

const node = (slug: string): GraphNode => ({ slug, title: slug.toUpperCase(), trackSlug: 'core', kind: 'core' });

describe('layoutGraph', () => {
  it('ranks prerequisites to the left of their dependents', () => {
    // C requires B requires A.
    const graph: CurriculumGraph = {
      nodes: [node('a'), node('b'), node('c')],
      edges: [
        { fromSlug: 'b', toSlug: 'a' },
        { fromSlug: 'c', toSlug: 'b' },
      ],
    };
    const { nodes } = layoutGraph(graph);
    const col = (slug: string) => nodes.find((n) => n.slug === slug)!.col;
    expect(col('a')).toBe(0);
    expect(col('b')).toBe(1);
    expect(col('c')).toBe(2);
    // strictly increasing x by column
    expect(nodes.find((n) => n.slug === 'a')!.x).toBeLessThan(nodes.find((n) => n.slug === 'c')!.x);
  });

  it('uses the longest prerequisite chain for a node with multiple prereqs', () => {
    // d depends on a (col 0) and c (col 2) -> col 3.
    const graph: CurriculumGraph = {
      nodes: [node('a'), node('b'), node('c'), node('d')],
      edges: [
        { fromSlug: 'b', toSlug: 'a' },
        { fromSlug: 'c', toSlug: 'b' },
        { fromSlug: 'd', toSlug: 'a' },
        { fromSlug: 'd', toSlug: 'c' },
      ],
    };
    const { nodes, edges } = layoutGraph(graph);
    expect(nodes.find((n) => n.slug === 'd')!.col).toBe(3);
    expect(edges).toHaveLength(4);
  });

  it('places isolated nodes in column 0 and returns positive dimensions', () => {
    const graph: CurriculumGraph = { nodes: [node('x'), node('y')], edges: [] };
    const { nodes, width, height } = layoutGraph(graph);
    expect(nodes.every((n) => n.col === 0)).toBe(true);
    expect(width).toBeGreaterThan(0);
    expect(height).toBeGreaterThan(0);
  });

  it('does not hang on an accidental cycle', () => {
    const graph: CurriculumGraph = {
      nodes: [node('a'), node('b')],
      edges: [
        { fromSlug: 'a', toSlug: 'b' },
        { fromSlug: 'b', toSlug: 'a' },
      ],
    };
    expect(() => layoutGraph(graph)).not.toThrow();
  });
});
