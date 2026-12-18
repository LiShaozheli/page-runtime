import type { FC, ReactNode } from 'react';
import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';

/**
 * 跨层级共享 store（PageSharedStore）。
 *
 * 与每个 ReportPage 独立的页面 store 不同，它是“公用黑板”：
 * - 根 ReportPage 自动创建一份，所有嵌套 ReportPage（布局栏、折叠面板、ModalButton 等）自动继承；
 * - 任意层级的自定义节点可用 useSharedState / useSharedActions 订阅和写入；
 * - 动作的 request / onSuccess 可通过 ctx.shared 读写；
 * - 页面仍各自持有独立运行时的 dataSource / formData / selectedRows，不因共享而串台。
 *
 * 典型用法：跨层级选中的客户草稿、向导步骤、父子弹窗正在编辑的临时模型、兄弟面板同步状态。
 */
export type SharedPageState = Record<string, unknown>;

export type PageSharedActions = {
  /** 读取当前值（非响应式；组件内展示请用 useSharedState）。 */
  get: <T = unknown>(key: string) => T | undefined;
  /** 写入单个键，立即通知所有层级的订阅组件。 */
  set: (key: string, value: unknown) => void;
  /** 基于旧值更新单个键。 */
  update: (key: string, updater: (previous: unknown) => unknown) => void;
  /** 批量合并多个键。 */
  patch: (values: SharedPageState) => void;
  /** 删除一个键。 */
  remove: (key: string) => void;
  /** 以新对象整体替换（常用于重置）。 */
  reset: (values?: SharedPageState) => void;
  /** 订阅任意键变化；返回取消订阅函数。 */
  subscribe: (listener: (values: SharedPageState) => void) => () => void;
};

export type PageSharedStore = {
  store: StoreApi<SharedPageState>;
  actions: PageSharedActions;
};

/** 创建独立共享 store；initial 作为初始值，之后由任意嵌套层级共同维护。 */
export function createSharedStore(
  initial: SharedPageState = {},
): PageSharedStore {
  const store = createStore<SharedPageState>()(() => ({ ...initial }));
  const actions: PageSharedActions = {
    get<T = unknown>(key: string): T | undefined {
      return store.getState()[key] as T | undefined;
    },
    set(key, value) {
      store.setState({ [key]: value });
    },
    update(key, updater) {
      store.setState((previous) => ({
        [key]: updater(previous[key]),
      }));
    },
    patch(values) {
      store.setState(values);
    },
    remove(key) {
      store.setState(
        (previous) => {
          const next = { ...previous };
          delete next[key];
          return next;
        },
        true,
      );
    },
    reset(values = {}) {
      store.setState({ ...values }, true);
    },
    subscribe(listener) {
      return store.subscribe((values) => listener(values));
    },
  };
  return { store, actions };
}

const SharedStoreContext = createContext<PageSharedStore | null>(null);

/** 放在 ReportPage 外层，让所有嵌套 ReportPage 继承同一个共享 store。 */
export const SharedStoreProvider: FC<{
  value: PageSharedStore;
  children: ReactNode;
}> = ({ value, children }) => (
  <SharedStoreContext.Provider value={value}>
    {children}
  </SharedStoreContext.Provider>
);

/** 读取当前上下文里的共享 store；不在 ReportPage 内时返回 null。 */
export function useOptionalSharedStore(): PageSharedStore | null {
  return useContext(SharedStoreContext);
}

/** 读取共享 store；必须在 ReportPage 内部使用。 */
export function useSharedStore(): PageSharedStore {
  const shared = useOptionalSharedStore();
  if (!shared) {
    throw new Error('useSharedStore / useSharedState 必须在 ReportPage 内使用');
  }
  return shared;
}

/** 响应式订阅共享 store 的某个切片；任意层级写入都会触发相关组件重渲染。 */
export function useSharedState<T>(
  selector: (values: SharedPageState) => T,
): T {
  const shared = useSharedStore();
  return useStore(shared.store, selector);
}

/** 获取共享 store 的写方法（引用稳定，可直接放进事件回调 / 动作钩子）。 */
export function useSharedActions(): PageSharedActions {
  return useSharedStore().actions;
}
