# PageDataPool 层级数据池设计

> 适用版本：PageRuntime `0.3.4+`。实现位置：`src/runtime/dataPool.tsx`、`src/runtime/store.tsx`、`src/components/ReportPage/index.tsx` 及各布局 / 动作组件。

## 1. 为什么需要数据池

低代码页面、配置式后台和嵌套布局里，常见的问题是：父页面、子页面、弹窗、兄弟面板、表格行内弹窗各自维护状态，跨层级联动只能靠 `props` 一层层传、回调一层层冒泡，或者把所有东西塞进一个扁平的全局对象。

- 逐层透传：层级一深，回调链极长，兄弟之间还要先冒到公共祖先。
- 扁平全局 store：能读写，但丢掉了 UI 的树形结构，路径靠约定，难以知道“这个数据属于哪个页面”，也容易把页面运行时状态和业务临时数据混在一起。

`PageDataPool` 的选择是：**让数据结构和 UI 结构同构**。

```text
UI 树                                    数据池树
─────────────────────────────────       ─────────────────────────────────────────────
ReportPage(root)                        root
 ├─ RowComponents                          ├─ content[2]/left[1]/page        （弹窗）
 │   └─ ModalButton → ReportPage           ├─ content[3]/columns[0]          （子页 A）
 ├─ GridLayout                             │   └─ content[1]/panels[0]      （孙页）
 │   ├─ 子页 A                             └─ content[3]/columns[1]          （子页 B）
 │   │   └─ NewCollapse → 孙页
 │   └─ 子页 B
 └─ ...
```

每个 `ReportPage` 对应数据树上一个节点。节点里保存该页面完整的运行时状态和该层级的业务数据。任何层级、任何动作都能按节点路径直接读写任意节点的数据，不需要逐层透传。

## 2. 核心数据模型

### 2.1 池状态

```ts
type PageDataPoolState = {
  rootPaths: string[];                  // 根节点路径（通常只有一个 root）
  nodes: Record<string, PageDataNode>;  // 路径 → 节点
};
```

### 2.2 节点

```ts
type PageDataNode = {
  id: string;                           // 与 path 相同
  path: string;                         // UI 树路径，也是节点唯一标识
  parentPath: string | null;            // 父节点路径；根节点为 null
  children: string[];                   // 直接子节点路径
  kind: PageDataNodeKind;               // root / nested / grid-column / collapse-panel / modal / node / custom
  title?: string;                       // 展示用标题
  pageName?: string;                    // 页面配置 name
  state: PageState;                     // 该页面的完整标准运行时状态
  values: Record<string, unknown>;      // 该层级任意业务数据
};
```

| 区域 | 存放什么 | 谁来写 |
|---|---|---|
| `node.state` | 运行时标准字段：`dataSource`、`formData`、`listData`、`totalCount`、`pagination`、`selectedRowsByTable`、`pollingData`、`pollingRunning`、`error`、`loading`、`activeTabKey` | 页面运行时适配器（`runtime.actions`、请求返回）以及任意跨层 `pool.update` |
| `node.values` | 当前层级的任意业务数据：草稿、选中项、临时模型、备注、审批状态、任意深度的对象/数组…… | 业务组件、动作回调、任意跨层 `pool.update` |

`state` 和 `values` 不是两个 store，它们在**同一个节点、同一棵不可变树**里。分开的原因只是避免业务字段（比如一个叫 `loading` 的字段）和运行时保留字段冲突；业务扩展数据全部放 `values`，形状完全自由。

### 2.3 路径约定

路径由组件在渲染树中的位置自动生成，不需要手写注册：

| UI 位置 | 路径片段 | 示例 |
|---|---|---|
| 根 `ReportPage` | `nodeKey ?? 'root'` | `root` |
| `Report` 的内容项 | `/content[i]` | `root/content[3]` |
| `GridLayout` 某一列 | `/columns[i]` | `root/content[3]/columns[0]` |
| `NewCollapse` 某个面板 | `/panels[i]` | `root/content[3]/columns[0]/content[1]/panels[0]` |
| `RowComponents` 左侧 / 右侧动作 | `/left[i]`、`/right[i]` | `root/content[2]/left[1]` |
| `ModalButton` 嵌套页 | `/page` | `root/content[2]/left[1]/page` |
| `AgTable` 行内动作（其内嵌弹窗页面） | `/rows[rowKey]/columns[col].actions[i]` | `root/content[2]/rows[C001]/columns[4].actions[0]/page` |

行内动作路径使用行主键 `rowKey`，保证不同行里同名动作打开的嵌套页是不同节点。若行主键缺省则退回 `rowIndex`。

## 3. 最小公共 API

数据池刻意只暴露 4 个键，没有 `setNodeValue`、`patchNodeState`、`setNodeDataSource` 之类的包装方法：

```ts
type PageDataPool = {
  getState(): PageDataPoolState;
  subscribe(listener: (state, previous) => void): () => void;
  update(recipe: (draft: Draft<PageDataPoolState>) => void): void;
  getRuntime(path: string): PageRuntime | undefined;
};
```

### 3.1 读取

React 组件里用 `useDataPoolState(selector)`，它订阅整棵树并只取需要的切片：

```tsx
// 读当前页面自己的数据
const dataSource = usePageState((state) => state.dataSource);

// 读任意节点的 values / state
const rootCustomer = useDataPoolState(
  (state) => state.nodes.root?.values.customer as string | undefined,
);
const childRows = useDataPoolState(
  (state) => state.nodes['root/content[3]/columns[1]']?.state.dataSource,
);

// 读整棵树（用于调试、树面板、遍历）
const nodes = useDataPoolState((state) => state.nodes);
const paths = useDataPoolState((state) => state.rootPaths);
```

非 React 场景：`pool.getState()`。需要在 React 外订阅：`const unsubscribe = pool.subscribe(listener)`。

**选择器要返回稳定引用或原始值**：返回新对象 / 新数组（例如 `(s) => Object.values(s.nodes)` 或 `(s) => s.nodes[path]?.values ?? {}` 在节点不存在时）会在每次快照比较时产生新引用，触发 React 的 `getSnapshot should be cached` 警告。正确写法是返回树里已有的对象引用，派生计算放到组件渲染阶段再做：

```ts
// 好：返回节点 values 原引用（可能 undefined）
const values = useDataPoolState((s) => s.nodes[path]?.values);
const customer = typeof values?.customer === 'string' ? values.customer : '';
```

### 3.2 写入：`update` + Immer

`update` 的配方拿到的是一棵可写的 `draft`，写法就是普通 JavaScript：

```tsx
const pool = usePageDataPool();

pool.update((draft) => {
  // 改根节点的业务数据
  draft.nodes.root.values.customer = '稳健投资';
  delete draft.nodes.root.values.legacyFlag;

  // 改孙页节点自己的 values
  draft.nodes[grandchildPath].values.note = '同意准入';
  draft.nodes[grandchildPath].values.approved = true;

  // 直接改子页 B 的标准运行时状态（dataSource）
  draft.nodes[childBPath].state.dataSource = {
    message: '由父级写入',
  };

  // 数组照常 push / splice / 排序（对 draft 而言是可变操作）
  const rows = draft.nodes.root.values.rows as Array<{ id: string }>;
  rows.push({ id: 'new-row' });
});
```

在动作的 `request` / `onSuccess` / `onFinish` 等回调里同样可用 `ctx.dataPool`：

```ts
request: async (ctx) => {
  const { nodes } = ctx.dataPool.getState();
  return {
    ok: true,
    data: {
      customer: nodes.root.values.customer,
      note: nodes[grandchildPath]?.values.note,
    },
  };
},
onSuccess: (result, ctx) => {
  ctx.dataPool.update((draft) => {
    draft.nodes.root.values.status = '已提交';
    draft.nodes.root.values.updatedBy = '父级动作';
  });
},
```

### 3.3 为什么用 Immer

- **调用侧自然**：直接写 `draft.nodes[path].values.x = ...`，不需要手写五六层对象展开。
- **结果不可变**：`update` 内部是 `store.setState(produce(recipe))`；Zustand 每次收到的是新树引用，未修改的节点保持原引用（结构共享），Selector 只在该切片变化时重渲染。
- **冻结保护**：Immer 默认冻结输出。`pool.getState()` 返回的树不能直接修改，必须放进 `update`；这样就不会出现“偷偷改了对象但 React 不知道”的情况。
- **Zustand 只负责通知**：订阅、选择器、React 绑定的活交给 Zustand，数据修改的活交给 Immer，两者都不需要再包一层自造协议。

约束：

- `recipe` 必须是同步的；有异步请求时先 `await`，拿到结果后再调用 `pool.update(...)`。
- `draft` 是 Proxy，不能保存到外部在配方结束后再用；需要留存的值先取出来。
- 普通对象 / 数组是主要数据结构；`Map` / `Set` / class 实例放进 `values` 时需要确认 Immer 配置或作为不可变原子值整体替换。

## 4. 单一数据来源与运行时适配器

页面运行时 `PageRuntime` 不再创建独立的本地 Zustand store。`runtime.store` 只是自身节点 `state` 的 StoreApi 适配器：

```text
runtime.store.getState()      → pool.getState().nodes[runtime.path].state
runtime.store.setState(...)   → pool.update(draft => 修改 draft.nodes[runtime.path].state)
runtime.store.subscribe(...)  → pool.subscribe(...)，仅当本节点 state 引用变化时回调
```

因此：

- `runtime.actions.setDataSource(...)`、`setFormData`、`setPagination`、`setLoading`、`resetPageData` 等仍照旧使用，实际上都写进池节点；
- 外部 `pool.update(draft => { draft.nodes[somePath].state.dataSource = ... })` 修改任意页面节点时，该页面的 `usePageState` / 表格 / 描述列表立刻收到通知并重渲染；
- 不存在“页面 state 一份、共享池里又一份”的双写问题；
- 跨页面运行命令用 `pool.getRuntime(path)?.refresh()` / `.search()` / `.changePage()` 等，直接调用目标页面的 `PageRuntime`，不把每个运行时方法再复制到池上。

## 5. 节点生命周期与路径注册

1. **根页面**：根 `ReportPage` 没有父运行时，自动 `createPageDataPool()`，并把 `initialValues` 写入 root 节点的 `values`。
2. **嵌套页面**：`GridLayout`、`NewCollapse`、`ModalButton`、`RowComponents`、`AgTable` 行内动作通过内部 `DataPathProvider` 给出将要挂载的 UI 位置；嵌套 `ReportPage` 读取该位置作为自己的 `path`，继承父级运行时同一个 `dataPool`，注册为父节点的子节点。
3. **注册时机**：`ReportPage` 通过 `useLayoutEffect` 注册节点并绑定运行时（`createPageRuntime` 对 `ReportPage` 使用 `autoRegister: false`）。这样不在 render 阶段更新数据池，不会触发 React “Cannot update a component while rendering” 警告；所有 layout effect 在任何被动请求 effect 之前执行完。
4. **子先于父**：React 的 layout effect 子组件先执行，可能先注册孙页再注册子页。`registerNode` 会把已经指向本路径的既有节点收进 `children`，父节点注册时也会认领已经存在的 `parentPath === path` 的节点，最终树结构正确。
5. **卸载 / 弹窗关闭**：`ReportPage` 卸载时先通过微任务延后，并用 mount token + `getRuntime(path) === runtime` 校验，再递归注销该节点及其子树和运行时引用；这兼容 React StrictMode 的双重 effect，也不会让旧组件的清理误删已经接管同一路径的新节点。ModalButton 关闭后其 `/page` 节点会从树里消失。
6. **多个根共享一个池**：显式传入 `dataPool={createPageDataPool()}` 并为每个根 `ReportPage` 指定唯一 `nodeKey`；`rootPaths` 保存所有根，节点用完整路径区分。

## 6. 跨层级与长数据链

数据池不设读写方向限制，业务需要多长的链都能写：

- **父 → 子 / 孙**：父节点 `pool.update(draft => { draft.nodes[GRANDCHILD].values.note = '...'; draft.nodes[GRANDCHILD].state.dataSource = ... })`，目标页面实时更新。
- **子 / 孙 → 祖先或兄弟**：任意节点 `pool.update(draft => { draft.nodes.root.values.approval = '已通过'; ... })`。
- **动作内跨层取数**：`ctx.dataPool.getState().nodes[...]` 读取任意节点；`ctx.dataPool.update(...)` 写回。
- **跨页运行时命令**：`ctx.dataPool.getRuntime(path)?.refresh({ resetPage: true })`。
- **配合表单 / 表格**：表单字段的实时联动用 ProForm 的 `onValuesChange / fieldProps(form) / dependencies`；需要把共享数据写进页面数据源时，在回调里 `pool.update(draft => { draft.nodes[ownPath].state.dataSource = ... })` 或直接改别的页面节点。

完整可运行例子见 Gallery 的 `?demo=cross-level`（源码 `src/demo/demos/crossLevel.tsx`）：父页面、GridLayout 子页 A/B、子页 A 内 NewCollapse 孙页、ModalButton 弹窗和父级 EffectButton 共享一棵树，节点树本身也渲染在页面上供对照。

## 7. 设计原则：为什么只有这几个 API

1. **一个通用数据模型 > 一组特化方法**：`update` 可以完成任意字段、任意深度、任意节点的修改；多一个 `setNodeXxx` 只是多一个要记的名字和一份要维护的语义。
2. **读直接读树，写直接改 draft**：读用 `getState / useDataPoolState`；写用 `update`。不需要 `getNodeValue / setNodeValue / updateNodeValue` 这种同一逻辑的三胞胎。
3. **内部生命周期不公开**：节点注册、注销、运行时绑定是 `ReportPage` / runtime 的内部职责，不是业务代码要调用的 API。
4. **修改的复杂度交给 Immer**，订阅交给 Zustand，UI 交给 ProComponents / antd / ag-grid；不自造不可变更新库，也不为每个组件重写适配协议。
5. **数据模型的自由度保留功能丰富性**：`values` 任意嵌套、任意类型，`state` 覆盖完整页面状态；需要复杂联动就写复杂的数据链，不通过砍功能换取 API 简单。

后续扩展也遵守这个边界：优先扩展**数据 / 现有 `update` 能表达的能力**，不轻易往 `PageDataPool` 上添新方法；确实要加公共 API 时，先问能否删掉另一个、能否交给成熟工具。

## 8. 适用范围与边界

### 适合

- UI 本身是**树形可组合**的页面结构：页面容器、栅格列、折叠面板、Tabs、嵌套弹窗 / 抽屉、表格行内弹窗，以及任意自定义节点组件；
- 配置式后台、低代码 / 无代码页面、表单-表格-详情混合的复杂业务页；
- 需要父↔子↔孙、兄弟、弹窗、表行动作之间做长链联动，且这些区域都能被 `ReportPage` + 布局/动作组件组织成树的场景。

### 不自动适用

数据池的自动注册和路径生成依赖这套运行时组件树：

- 如果页面 UI 不是由 `ReportPage` + `GridLayout / NewCollapse / ModalButton / RowComponents / AgTable` 组合，而是散落的任意 React 组件、顶层手动渲染的独立组件树、第三方库内部不经过 `DataPathProvider` 的私密子树，它们**不会自动成为数据节点**；
- 若把 `ReportPage` 挂到脱离父运行时的门户 / 另一棵 React 根里，它不会自动继承父池，需要显式 `dataPool` 自行组织；
- 这种场景需要额外的适配层（把宿主组件树映射为节点并给出路径）才能复用数据池，否则直接用普通 Zustand / Immer store 更简单。

所以这是一个**面向树形页面结构的数据池**，不是一个能自动接管任意前端组件树的通用状态库。它的好用程度取决于 UI 是否按页面节点递归组合——这也是 `PageConfig` 架构的核心前提。

### 其他边界

- 数据池是页面运行时的**内存树**：不持久化，刷新后由 `initialValues` / 页面请求重建；需要保存时由业务层或宿主自行序列化到后端 / storage。
- 它不是服务端数据缓存、路由状态或跨标签页同步方案；这些应交给专门工具（如 TanStack Query / 路由 / BroadcastChannel 等），数据池只承载页面运行时与页面树内共享的业务临时数据。
- 节点路径与 UI 结构顺序、行主键、动作下标绑定；调整页面内容顺序或行主键变化会改变路径，业务代码中避免到处硬编码，优先用 `usePageNodePath()` / 已知节点引用或树遍历。
- 编辑器目前只能编辑可序列化 `PageConfig`；复杂联动、长链写在 TS 函数 / 自定义节点里，`values` 不参与可序列化校验。
- 大表格 / 高频输入场景要注意选择器粒度和更新范围：选择器返回原始值或稳定引用，更新尽量只碰必要的节点字段。

## 9. 实现与验证索引

| 内容 | 位置 |
|---|---|
| 数据池模型、Immer `update`、内部注册函数、hooks | `src/runtime/dataPool.tsx` |
| 运行时 StoreApi 适配器、`ctx.dataPool / ctx.path`、`runtime.dataPool / runtime.path` | `src/runtime/store.tsx`、`src/runtime/types.ts` |
| 根页面 / 嵌套页面节点注册、注销、meta 更新 | `src/components/ReportPage/index.tsx` |
| UI 路径上下文 | `src/components/Report/index.tsx`、`GridLayout`、`NewCollapse`、`RowComponents`、`ModalButton`、`AgTable` |
| 跨层级可运行 Demo | `src/demo/demos/crossLevel.tsx`（`?demo=cross-level`） |
| 单测 | `tests/dataPool.test.tsx`（树/公共 API 仅 4 键、Immer 不可变/冻结/结构共享、运行时适配器、整树路径、任意层读写、多根共享） |
| e2e | `tests/gallery.e2e.mjs` 的 cross-level 段（父→子/孙、子→父/兄弟、孙→根、弹窗注册/注销、父动作长链） |
