export type EditorPath = (string | number)[];

export function getAtPath(root: unknown, path: EditorPath): unknown {
  return path.reduce<unknown>((current, key) => {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current) && typeof key === 'number') return current[key];
    if (typeof current === 'object' && typeof key === 'string') {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, root);
}

export function setAtPath(root: unknown, path: EditorPath, value: unknown): unknown {
  if (path.length === 0) return value;
  const [head, ...rest] = path;
  if (Array.isArray(root) && typeof head === 'number') {
    const copy = root.slice();
    copy[head] = setAtPath(root[head], rest, value);
    return copy;
  }
  if (root && typeof root === 'object' && !Array.isArray(root) && typeof head === 'string') {
    const record = root as Record<string, unknown>;
    return { ...record, [head]: setAtPath(record[head], rest, value) };
  }
  return root;
}

export function pathKey(path: EditorPath): string {
  return path.length === 0 ? '$' : path.map(String).join('.');
}
