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

export function removeAtPath(root: unknown, path: EditorPath): unknown {
  if (path.length === 0) return root;
  const parentPath = path.slice(0, -1);
  const last = path[path.length - 1];
  const parent = getAtPath(root, parentPath);
  if (Array.isArray(parent) && typeof last === 'number') {
    const next = parent.slice();
    next.splice(last, 1);
    return setAtPath(root, parentPath, next);
  }
  if (parent && typeof parent === 'object' && typeof last === 'string') {
    const next = { ...(parent as Record<string, unknown>) };
    delete next[last];
    return setAtPath(root, parentPath, next);
  }
  return root;
}

export function moveInArray(
  root: unknown,
  path: EditorPath,
  offset: -1 | 1,
): unknown {
  if (path.length === 0) return root;
  const last = path[path.length - 1];
  if (typeof last !== 'number') return root;
  const parentPath = path.slice(0, -1);
  const parent = getAtPath(root, parentPath);
  if (!Array.isArray(parent)) return root;
  const target = last + offset;
  if (target < 0 || target >= parent.length) return root;
  const next = parent.slice();
  [next[last], next[target]] = [next[target], next[last]];
  return setAtPath(root, parentPath, next);
}
