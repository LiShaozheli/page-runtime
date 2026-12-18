import type { FC, ReactNode } from 'react';
import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type {
  PageRuntime,
  PageState,
  PageStatePatch,
  RefreshOptions,
} from './types';

/**
 * PageDataPool：整棵页面 UI 树的共享数据池（0.3.3 起的唯一跨层数据源）。
 *
 * 设计原则：
 * 1. 池里保存所有层级的所有数据：每个 ReportPage 是树上的一个节点，节点的 `state` 就是该页面的
 *    完整 PageState（dataSource / formData / listData / pagination / selectedRowsByTable / pollingData ...），
 *    节点的 `values` 是该层可放任意业务数据的扩展区。
 * 2. 节点路径按 UI 嵌套结构生成，例如：
 *      root
 *      root/content[3]/columns[0]
 *      root/content[3]/columns[0]/content[1]/panels[0]
 *      root/content[2]/left[1]/page
 *    每个节点保存 parentPath / children / kind / title / pageName，整棵树可遍历、可订阅。
 * 3. 不限制读写方向：任何层级的组件/动作都能拿 pool.actions，按任意路径读写任意节点的 state / values，
 *    也可以 getRuntime(path) 调任意页面的 refresh / search / changePage 等运行时命令。
 * 4. 每个页面的运行时 store 只是本节点 state 的适配视图，不再有“页面一份、共享一份”的双重状态；
 *    外部直接改某个节点的 dataSource，该页面订阅者立即重渲染。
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
  /** 该层级页面的完整运行时状态（唯一真实来源，不再复制到别处）。 */
  state: PageState;
  /** 该层级可挂任意业务数据的扩展区；形状完全由业务决定，池不限制键和类型。 */
  values: Record<string, unknown>;
};

export type PageDataPoolState = {
  /** 没有父节点的根页面路径列表（通常只有一个 root；显式共用池时可有多个根）。 */
  rootPaths: string[];
  nodes: Record<string, PageDataNode>;
};

export type RegisterPageNodeOptions = {
  path: string;
  parentPath?: string | null;
  kind?: PageDataNodeKind;
  title?: string;
  pageName?: string;
  state: PageState;
  values?: Record<string, unknown>;
};

export type PageDataPoolActions = {
  /** 读取节点快照；不存在返回 undefined。 */
  getNode: (path: string) => PageDataNode | undefined;
  /** 读取某个页面节点的标准页面状态。 */
  getNodeState: (path: string) => PageState | undefined;
  /** 读取某个节点的全部扩展数据。 */
  getNodeValues: (path: string) => Record<string, unknown> | undefined;
  /** 读取某个节点扩展数据的任意键。 */
  getNodeValue: <T = unknown>(path: string, key: string) => T | undefined;
  /** 写某个节点扩展数据的任意键，所有订阅者实时收到。 */
  setNodeValue: (path: string, key: string, value: unknown) => void;
  /** 基于旧值更新某个节点扩展数据的键。 */
  updateNodeValue: (
    path: string,
    key: string,
    updater: (previous: unknown) => unknown,
  ) => void;
  /** 合并写入某个节点的多个扩展键。 */
  patchNodeValues: (path: string, values: Record<string, unknown>) => void;
  /** 删除某个节点扩展数据的一个键。 */
  removeNodeValue: (path: string, key: string) => void;
  /** 整体替换某个节点的标准页面状态（等价于运行时 store.setState(next, true)）。 */
  setNodeState: (path: string, state: PageState) => void;
  /** 局部合并某个节点的标准页面状态（对象或基于旧 state 返回 patch 的函数）。 */
  patchNodeState: (path: string, patch: PageStatePatch) => void;
  /** 基于旧 state 返回完整新 state。 */
  updateNodeState: (
    path: string,
    updater: (previous: PageState) => PageState,
  ) => void;
  /** 任意层级直接替换另一个页面的 dataSource（会自动影响其表格/表单/描述列表等）。 */
  setNodeDataSource: (path: string, dataSource: unknown) => void;
  /** 任意层级直接合并修改另一个页面的 formData。 */
  patchNodeFormData: (path: string, formData: Record<string, unknown>) => void;
  /** 任意层级直接调用另一个页面的 refresh（走该页面的 request 与取消保护）。 */
  refreshNode: (path: string, options?: RefreshOptions) => Promise<void>;
  /** 取到另一个页面的完整 PageRuntime（refresh / search / changePage / handles 等全可用）。 */
  getRuntime: (path: string) => PageRuntime | undefined;
  /** 更新节点展示信息（title / pageName，不改数据）。 */
  updateNodeMeta: (
    path: string,
    meta: { title?: string; pageName?: string },
  ) => void;
  /** 内部/高级 API：注册页面节点（同路径重复注册会以新运行时覆盖旧节点）。 */
  registerNode: (options: RegisterPageNodeOptions) => void;
  /** 内部/高级 API：移除节点及其全部子孙节点与运行时引用。 */
  unregisterNode: (path: string) => void;
  /** 内部 API：绑定该路径的页面运行时，供 getRuntime / refreshNode 使用。 */
  attachRuntime: (path: string, runtime: PageRuntime) => void;
  /** 内部 API：解除运行时绑定。 */
  detachRuntime: (path: string) => void;
};

export type PageDataPool = {
  store: StoreApi<PageDataPoolState>;
  actions: PageDataPoolActions;
};

export function createPageDataPool(): PageDataPool {
  const store = createStore<PageDataPoolState>()(() => ({
    rootPaths: [],
    nodes: {},
  }));
  const runtimes = new Map<string, PageRuntime>();

  const updateNode = (
    path: string,
    mutate: (node: PageDataNode) => PageDataNode,
  ): void => {
    store.setState((previous) => {
      const node = previous.nodes[path];
      if (!node) return previous;
      const nextNode = mutate(node);
      if (nextNode === node) return previous;
      return {
        ...previous,
        nodes: { ...previous.nodes, [path]: nextNode },
      };
    });
  };

  const actions: PageDataPoolActions = {
    getNode(path) {
      return store.getState().nodes[path];
    },
    getNodeState(path) {
      return store.getState().nodes[path]?.state;
    },
    getNodeValues(path) {
      return store.getState().nodes[path]?.values;
    },
    getNodeValue<T = unknown>(path: string, key: string): T | undefined {
      return store.getState().nodes[path]?.values[key] as T | undefined;
    },
    setNodeValue(path, key, value) {
      updateNode(path, (node) => ({
        ...node,
        values: { ...node.values, [key]: value },
      }));
    },
    updateNodeValue(path, key, updater) {
      updateNode(path, (node) => ({
        ...node,
        values: { ...node.values, [key]: updater(node.values[key]) },
      }));
    },
    patchNodeValues(path, values) {
      updateNode(path, (node) => ({
        ...node,
        values: { ...node.values, ...values },
      }));
    },
    removeNodeValue(path, key) {
      updateNode(path, (node) => {
        if (!(key in node.values)) return node;
        const nextValues = { ...node.values };
        delete nextValues[key];
        return { ...node, values: nextValues };
      });
    },
    setNodeState(path, state) {
      updateNode(path, (node) => ({ ...node, state }));
    },
    patchNodeState(path, patch) {
      updateNode(path, (node) => {
        const partial =
          typeof patch === 'function' ? patch(node.state) : patch;
        return { ...node, state: { ...node.state, ...partial } };
      });
    },
    updateNodeState(path, updater) {
      updateNode(path, (node) => ({
        ...node,
        state: updater(node.state),
      }));
    },
    setNodeDataSource(path, dataSource) {
      updateNode(path, (node) => ({
        ...node,
        state: { ...node.state, dataSource },
      }));
    },
    patchNodeFormData(path, formData) {
      updateNode(path, (node) => ({
        ...node,
        state: { ...node.state, formData: { ...node.state.formData, ...formData } },
      }));
    },
    async refreshNode(path, options) {
      const runtime = runtimes.get(path);
      if (!runtime) {
        throw new Error(`数据池节点不存在或尚未挂载页面运行时：${path}`);
      }
      await runtime.refresh(options);
    },
    getRuntime(path) {
      return runtimes.get(path);
    },
    updateNodeMeta(path, meta) {
      updateNode(path, (node) => ({
        ...node,
        title: meta.title ?? node.title,
        pageName: meta.pageName ?? node.pageName,
      }));
    },
    registerNode(options) {
      const {
        path,
        parentPath = null,
        kind = 'nested',
        title,
        pageName,
        state,
        values = {},
      } = options;
      // 重建同路径节点前先递归清理旧子树，防止 HMR / 重挂载留下孤儿节点。
      actions.unregisterNode(path);
      store.setState((previous) => {
        const existingNodes = previous.nodes;
        // 嵌套子节点可能先于父节点完成 layout effect 注册：先把已经指向本路径的节点收为 children。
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
        } else {
          rootPaths = rootPaths.includes(path)
            ? rootPaths
            : [...rootPaths, path];
        }
        return { rootPaths, nodes };
      });
    },
    unregisterNode(path) {
      runtimes.delete(path);
      store.setState((previous) => {
        const target = previous.nodes[path];
        if (!target) return previous;
        const toRemove = new Set<string>();
        const collect = (currentPath: string) => {
          if (toRemove.has(currentPath)) return;
          toRemove.add(currentPath);
          const current = previous.nodes[currentPath];
          current?.children.forEach(collect);
        };
        collect(path);
        const nodes: Record<string, PageDataNode> = {};
        for (const [key, node] of Object.entries(previous.nodes)) {
          if (toRemove.has(key)) {
            runtimes.delete(key);
            continue;
          }
          nodes[key] =
            node.children.includes(path)
              ? { ...node, children: node.children.filter((child) => child !== path) }
              : node;
        }
        return {
          rootPaths: previous.rootPaths.filter((root) => !toRemove.has(root)),
          nodes,
        };
      });
    },
    attachRuntime(path, runtime) {
      runtimes.set(path, runtime);
    },
    detachRuntime(path) {
      runtimes.delete(path);
    },
  };

  return { store, actions };
}

/** 描述一个 UI 位置即将挂载的页面节点：路径 + 期望的节点类型/标题。 */
export type DataNodeLocation = {
  path: string;
  kind?: PageDataNodeKind;
  title?: string;
};

const DataPathContext = createContext<DataNodeLocation | null>(null);

/** 由布局/表格/动作组件包裹子树，告诉其中的嵌套 ReportPage 应该注册到哪条 UI 路径。 */
export const DataPathProvider: FC<{
  value: DataNodeLocation;
  children: ReactNode;
}> = ({ value, children }) => (
  <DataPathContext.Provider value={value}>{children}</DataPathContext.Provider>
);

/** 读取当前 UI 路径位置；不在任何路径包裹内时返回 null。 */
export function useOptionalDataLocation(): DataNodeLocation | null {
  return useContext(DataPathContext);
}

const PageDataPoolContext = createContext<PageDataPool | null>(null);

/** 放在 ReportPage 外层；整棵嵌套树共享同一个 PageDataPool 实例。 */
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
  if (!pool) {
    throw new Error('usePageDataPool 必须在 ReportPage 内使用');
  }
  return pool;
}

/** 响应式订阅整棵数据池树（可读取任意节点 state / values，任意层级写入都会触发切片更新）。 */
export function useDataPoolState<T>(
  selector: (state: PageDataPoolState) => T,
): T {
  const pool = usePageDataPool();
  return useStore(pool.store, selector);
}

/** 数据池写方法；引用稳定，可放进事件回调、useEffect 或动作函数。 */
export function useDataPoolActions(): PageDataPoolActions {
  return usePageDataPool().actions;
}

/** 订阅任意路径节点的完整快照。 */
export function useDataNode(path: string): PageDataNode | undefined {
  return useDataPoolState((state) => state.nodes[path]);
}

/** 订阅任意路径节点的标准页面状态切片。 */
export function useDataNodeState<T>(
  path: string,
  selector: (state: PageState) => T,
): T | undefined {
  return useDataPoolState((state) => {
    const node = state.nodes[path];
    return node ? selector(node.state) : undefined;
  });
}

/** 订阅任意路径节点的单个扩展值。 */
export function useDataNodeValue<T = unknown>(
  path: string,
  key: string,
): T | undefined {
  return useDataPoolState(
    (state) => state.nodes[path]?.values[key] as T | undefined,
  );
}
