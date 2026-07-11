import { describe, it, expect } from 'vitest';
import { updateAt, removeAt, insertAt, append, moveUp, moveDown } from './arrayEditing';

describe('updateAt', () => {
  it('replaces the item at index, leaving others and the original array untouched', () => {
    const list = [1, 2, 3];
    const next = updateAt(list, 1, 99);
    expect(next).toEqual([1, 99, 3]);
    expect(list).toEqual([1, 2, 3]);
  });
});

describe('removeAt', () => {
  it('removes only the item at index', () => {
    expect(removeAt(['a', 'b', 'c'], 1)).toEqual(['a', 'c']);
  });
  it('is a no-op for an out-of-range index', () => {
    expect(removeAt(['a', 'b'], 5)).toEqual(['a', 'b']);
  });
});

describe('insertAt / append', () => {
  it('inserts at the given position', () => {
    expect(insertAt(['a', 'c'], 1, 'b')).toEqual(['a', 'b', 'c']);
  });
  it('append adds to the end', () => {
    expect(append(['a'], 'b')).toEqual(['a', 'b']);
  });
});

describe('moveUp / moveDown', () => {
  it('swaps with the previous item', () => {
    expect(moveUp(['a', 'b', 'c'], 1)).toEqual(['b', 'a', 'c']);
  });
  it('swaps with the next item', () => {
    expect(moveDown(['a', 'b', 'c'], 1)).toEqual(['a', 'c', 'b']);
  });
  it('is a no-op at the top boundary', () => {
    expect(moveUp(['a', 'b'], 0)).toEqual(['a', 'b']);
  });
  it('is a no-op at the bottom boundary', () => {
    expect(moveDown(['a', 'b'], 1)).toEqual(['a', 'b']);
  });
});
