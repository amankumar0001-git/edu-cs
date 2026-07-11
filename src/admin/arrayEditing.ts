/** Generic, immutable array helpers for editable lists (chapters, topics,
 *  subtopics, resources, tag lists). Pure — no React, no server shape assumed. */

export const updateAt = <T>(list: T[], index: number, value: T): T[] =>
  list.map((item, i) => (i === index ? value : item));

export const removeAt = <T>(list: T[], index: number): T[] =>
  list.filter((_, i) => i !== index);

export const insertAt = <T>(list: T[], index: number, value: T): T[] => [
  ...list.slice(0, index),
  value,
  ...list.slice(index),
];

export const append = <T>(list: T[], value: T): T[] => [...list, value];

/** Swap `index` with its neighbor in `direction`. No-op at either boundary. */
export const move = <T>(list: T[], index: number, direction: -1 | 1): T[] => {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};

export const moveUp = <T>(list: T[], index: number): T[] => move(list, index, -1);
export const moveDown = <T>(list: T[], index: number): T[] => move(list, index, 1);
