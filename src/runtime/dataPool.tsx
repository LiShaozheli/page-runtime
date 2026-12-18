import { produce } from 'immer';
import type { Draft } from 'immer';
import type { FC, ReactNode } from 'react';
import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type { PageRuntime, PageState } from './types';

/**
 * PageDataPool：整棵页面 UI 树唯一的层级数据池。
 *
 * 对使用者只暴露两件事：
 *   读：useDataPoolState((state) => ...) 或 pool.getState()
 *   写：pool.update((draft) => { ... 像改普通对象一样改任意节点 ... })
 *
 * update 用 Immer 把“直接改草稿”转换成不可变新树；Zustand 负责通知订阅者。
 * 节点路径与 UI 嵌套一致（root/content[i]/columns[i]...）；每个节点保存完整 PageState（state）
 * 与任意业务扩展数据（values）。任意层级可按任意路径读写任意节点。
 */
export type PageDataNodeKind =
  | 'root'
  | 'nested'
  | 'grid-column'
  | 'collapse-panel'
  | 'modal'
  | 'node'
  | 'custom';

export type PageDataNode = {
  id: string;
  path: string;
  parentPath: string | null;
  children: string[];
  kind: PageDataNodeKind;
  title?: string;
  pageName?: string;
  /** 页面运行时保留的标准状态，由 runtime.store 适配器读写。 */
  state: PageState;
  /** 业务任意扩展数据，形状完全自由。 */
  values: Record<string, unknown>;
};

export type PageDataPoolState = {
  rootPaths: string[];
  nodes: Record<string, PageDataNode>;
};

export type PageDataPoolRecipe = (draft: Draft<PageDataPoolState>) => void;

/** 数据池公共 API 只有读、订阅、改、取运行时；没有 setNodeXxx 之类的包装方法。 */
export type PageDataPool = {
  getState: () => PageDataPoolState;
  subscribe: (
    listener: (state: PageDataPoolState, previous: PageDataPoolState) => void,
  ) => () => void;
  update: (recipe: PageDataPoolRecipe) => void;
  getRuntime: (path: string) => PageRuntime | undefined;
};

/** 模块内部注册信息，不进入公共 dataPool 对象，也不从包入口导出。 */
export type RegisterPageNodeOptions = {
  path: string;
  parentPath?: string | null;
  kind?: PageDataNodeKind;
  title?: string;
  pageName?: string;
  state: PageState;
  values?: Record<string, unknown>;
};

type PoolInternals = {
  store: StoreApi<PageDataPoolState>;
  runtimes: Map<string, PageRuntime>;
  registerNode: (options: RegisterPageNodeOptions) => void;
  unregisterNode: (path: string) => void;
  attachRuntime: (path: string, runtime: PageRuntime) => void;
};

const poolInternals = new WeakMap<PageDataPool, PoolInternals>();

export function createPageDataPool(): PageDataPool {
  const store = createStore<PageDataPoolState>()(() => ({
    rootPaths: [],
    nodes: {},
  }));
  const runtimes = new Map<string, PageRuntime>();

  function unregisterNode(path: string): void {
    runtimes.delete(path);
    store.setState((previous) => {
      const target = previous.nodes[path];
      if (!target) return previous;
      const toRemove = new Set<string>();
      const collect = (currentPath: string) => {
        if (toRemove.has(currentPath)) return;
        toRemove.add(currentPath);
        previous.nodes[currentPath]?.children.forEach(collect);
      };
      collect(path);
      const nodes: Record<string, PageDataNode> = {};
      for (const [key, node] of Object.entries(previous.nodes)) {
        if (toRemove.has(key)) {
          runtimes.delete(key);
          continue;
        }
        nodes[key] = node.children.includes(path)
          ? { ...node, children: node.children.filter((child) => child !== path) }
          : node;
      }
      return {
        rootPaths: previous.rootPaths.filter((root) => !toRemove.has(root)),
        nodes,
      };
    });
  }

  function registerNode(options: RegisterPageNodeOptions): void {
    const {
      path,
      parentPath = null,
      kind = 'nested',
      title,
      pageName,
      state,
      values = {},
    } = options;
    // 同路径重复注册（HMR / 重挂载）先清理旧子树，避免孤儿节点。
    unregisterNode(path);
    store.setState((previous) => {
      const existingNodes = previous.nodes;
      // 子节点可能先于父节点完成 layout effect 注册：先把已经指向本路径的节点收为 children。
      const existingChildren = Object.keys(existingNodes).filter(
        (key) => key !== path && existingNodes[key].parentPath === path,
      );
      const node: PageDataNode = {
        id: path,
        path,
        parentPath,
        children: existingChildren,
        kind,
        title,
        pageName,
        state,
        values: { ...values },
      };
      const nodes: Record<string, PageDataNode> = {
        ...previous.nodes,
        [path]: node,
      };
      let rootPaths = previous.rootPaths;
      if (parentPath) {
        const parent = nodes[parentPath];
        if (parent) {
          nodes[parentPath] = {
            ...parent,
            children: parent.children.includes(path)
              ? parent.children
              : [...parent.children, path],
          };
        }
      } else if (!rootPaths.includes(path)) {
        rootPaths = [...rootPaths, path];
      }
      return { rootPaths, nodes };
    });
  }

  const pool: PageDataPool = {
    getState: () => store.getState(),
    subscribe: (listener) => store.subscribe(listener),
    update: (recipe) => {
      // Immer：调用方直接写 draft（draft.nodes[path].values.customer = ...），输出保持不可变 + 结构共享。
      store.setState(produce(recipe));
    },
    getRuntime: (path) => runtimes.get(path),
  };
  poolInternals.set(pool, {
    store,
    runtimes,
    registerNode,
    unregisterNode,
    attachRuntime: (path, runtime) => {
      runtimes.set(path, runtime);
    },
  });
  return pool;
}

function getInternals(pool: PageDataPool): PoolInternals {
  const internals = poolInternals.get(pool);
  if (!internals) throw new Error('无效的 PageDataPool 实例');
  return internals;
}

/** 内部：React hooks / runtime 适配器读取底层 Zustand store。 */
export function getPoolStore(pool: PageDataPool): StoreApi<PageDataPoolState> {
  return getInternals(pool).store;
}

/** 内部：ReportPage layout effect 注册节点（不公开到包入口）。 */
export function registerPageNode(
  pool: PageDataPool,
  options: RegisterPageNodeOptions,
): void {
  getInternals(pool).registerNode(options);
}

/** 内部：ReportPage 卸载时注销节点。 */
export function unregisterPageNode(pool: PageDataPool, path: string): void {
  getInternals(pool).unregisterNode(path);
}

/** 内部：绑定页面运行时供 pool.getRuntime(path) 使用。 */
export function attachPageRuntime(
  pool: PageDataPool,
  path: string,
  runtime: PageRuntime,
): void {
  getInternals(pool).attachRuntime(path, runtime);
}

/** UI 路径位置（内部）：嵌套 ReportPage 依据它注册到数据池树对应路径。 */
export type DataNodeLocation = {
  path: string;
  kind?: PageDataNodeKind;
  title?: string;
};

const DataPathContext = createContext<DataNodeLocation | null>(null);

export const DataPathProvider: FC<{
  value: DataNodeLocation;
  children: ReactNode;
}> = ({ value, children }) => (
  <DataPathContext.Provider value={value}>{children}</DataPathContext.Provider>
);

export function useOptionalDataLocation(): DataNodeLocation | null {
  return useContext(DataPathContext);
}

const PageDataPoolContext = createContext<PageDataPool | null>(null);

export const PageDataPoolProvider: FC<{
  value: PageDataPool;
  children: ReactNode;
}> = ({ value, children }) => (
  <PageDataPoolContext.Provider value={value}>
    {children}
  </PageDataPoolContext.Provider>
);

export function useOptionalPageDataPool(): PageDataPool | null {
  return useContext(PageDataPoolContext);
}

export function usePageDataPool(): PageDataPool {
  const pool = useOptionalPageDataPool();
  if (!pool) throw new Error('usePageDataPool 必须在 ReportPage 内使用');
  return pool;
}

/** 响应式读取整棵数据池树；返回稳定引用或原始值时不会多余重渲染。 */
export function useDataPoolState<T>(
  selector: (state: PageDataPoolState) => T,
): T {
  const pool = usePageDataPool();
  return useStore(getPoolStore(pool), selector);
}
