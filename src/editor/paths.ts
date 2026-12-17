export type EditorPath = (string | number)[];

export function pathKey(path: EditorPath): string {
  return JSON.stringify(path);
}

export function getAtPath(root: any, path: EditorPath): any {
  return path.reduce((value, key) => (value == null ? value : value[key]), root);
}

export function setAtPath<T>(
  root: T,
  path: EditorPath,
  updater: (node: any) => any,
): T {
  if (path.length === 0) return updater(root);
  const [head, ...rest] = path;
  if (Array.isArray(root)) {
    const next = [...root];
    next[head as number] = setAtPath(root[head as number], rest, updater);
    return next as unknown as T;
  }
  return {
    ...(root as any),
    [head]: setAtPath((root as any)?.[head], rest, updater),
  } as T;
}

export function isPathValid(root: any, path: EditorPath): boolean {
  let value = root;
  for (const key of path) {
    if (value == null || typeof value !== 'object' || !(key in value)) {
      return false;
    }
    value = value[key];
  }
  return true;
}

export function removeAtPath<T>(root: T, path: EditorPath): T {
  if (path.length === 0) return root;
  const parentPath = path.slice(0, -1);
  const key = path[path.length - 1];
  const parent = getAtPath(root, parentPath);
  if (Array.isArray(parent) && typeof key === 'number') {
    const next = [...parent];
    next.splice(key, 1);
    return setAtPath(root, parentPath, () => next);
  }
  if (parent && typeof parent === 'object') {
    const next = { ...parent };
    delete next[key];
    return setAtPath(root, parentPath, () => next);
  }
  return root;
}

export function moveInArray<T>(
  root: T,
  arrayPath: EditorPath,
  index: number,
  delta: number,
): T {
  const array = getAtPath(root, arrayPath);
  if (!Array.isArray(array)) return root;
  const target = index + delta;
  if (index < 0 || index >= array.length || target < 0 || target >= array.length) {
    return root;
  }
  const next = [...array];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return setAtPath(root, arrayPath, () => next);
}
