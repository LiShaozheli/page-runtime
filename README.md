# PageRuntime

用 JS/JSON 对象描述一个中后台页面：查询表单、操作按钮、表格、分页和弹窗，由同一个运行时渲染。PageRuntime 源于内部页面引擎 **PageComponent / ReportPage** 的通用内核，现以 MIT 许可开源，并附带一个可直接运行的离线示例。

当前版本：**0.2.0**（变更记录见 [`CHANGELOG.md`](CHANGELOG.md)）。

## 安装（npm）

```bash
npm install page-runtime react react-dom
```

```tsx
import 'page-runtime/style.css';
import { ReportPage, validatePageConfig } from 'page-runtime';
```

- `react` / `react-dom` 是 peerDependencies（`^18 || ^19`），由宿主应用提供；
- 发布包提供 ESM（`lib/index.js`）、CJS（`lib/index.cjs`）、类型声明（`lib/index.d.ts`）与样式（`lib/style.css`）；
- JSON Schema 可通过 `page-runtime/schema/page-runtime.schema.json` 读取；
- 本地构建 npm 发布产物用 `npm run build:lib`；构建 Demo/文档站仍用 `npm run build`。

![demo](docs/demo.png)

<p><img src="docs/nested-containers.png" alt="抽屉里的 GridLayout、NewCollapse 与更深一层 Modal" width="49%" /> <img src="docs/nested-tables.png" alt="明细页里的 Tabs 与嵌套表格" width="49%" /></p>

> PageRuntime 是一个轻量、无需可视化编辑器即可使用的 React 页面运行时：页面协议、请求适配、表格封装、动作组件和示例都在仓库内，适合希望用 React 代码掌控页面配置与扩展的团队。项目还在整理中，不是生产级框架，欢迎参考、试用和提意见。

## 快速开始

运行 Demo 需要 Node.js 18+；运行测试工具链需要 Node ≥22.22.2（当前由 Volta 管理并升级到 Node 22.22.2）。

```bash
npm install
npm run dev        # http://127.0.0.1:5188
npm run typecheck  # tsc --noEmit
npm run build
```

当前工具链：Vite 8.4、TypeScript 7.0、Vitest 5.1、@vitejs/plugin-react 6.3、jsdom 31.3、@testing-library/dom 10.4.2、@testing-library/react 16.3.3、playwright-core 1.66；Node 由 Volta 管理并升级到 22.22.2（满足 jsdom 31 的要求）。运行时仍保持 React 18 / Ant Design 5 / ProComponents 2.8 / ag-grid 27.3（锁定，未跨 major）/ Zustand 5。

Demo 使用内存里的 mock 数据和请求函数，不需要后端。现在它展示的是一个更完整的交易台账页面：

- **顶部 Tabs**：`台账列表` 与 `组合概览`，两个页签各有独立的 `request` 和内容配置；概览包含 `descriptions`、汇总 `table` 与 `newCollapse`。
- **台账列表**：按产品 / 策略类别 / 风险等级 / 状态 / 关键字查询和重置；`新建台账` 弹窗表单（校验必填项，提交后写入内存数据集并刷新列表，概览汇总也会随之变化）；`核对选中行` 异步按钮（带确认和 loading）；行勾选与分页；每行可打开 `查看明细` 抽屉。
- **多层嵌套**：
  - 点工具栏的 **`嵌套页面演示`**：`Drawer → Tabs → GridLayout（左列独立 request、右列 NewCollapse）→ 折叠面板里的 ModalButton → Modal`。
  - 点任意行的 **`查看明细`**：`Tabs → Drawer → Descriptions → GridLayout → NewCollapse → 嵌套 Table`；切到「持仓与流水」可看到两个由 `NewCollapse` 面板承载的嵌套表格（资产持仓、交易流水）。
- **右侧页面元数据**：面板由左侧 Demo 正在使用的 `PageModel` 直接序列化，可切换查看 `入口 PageModel`、`台账列表`、`组合概览`、`行明细 Drawer`、`嵌套演示 Drawer`；函数以 `ƒ 函数名()`、ReactNode 以 `<Component />` 标记，配置改动会即时反映到元数据。
- **配置式编辑器 MVP**：点 Demo 顶部“打开配置编辑器 →”或访问 `?mode=editor`。左侧是递归页面结构树（页面 / 内容 / 动作 / 嵌套页面 / 折叠面板），中间是本地 mock 数据驱动的实时预览，右侧按节点编辑常用属性；支持添加内容项、添加动作、增删列、选择/编辑嵌套页面、单节点 JSON、整页 JSON 导入/下载/校验反馈、重置示例。编辑器只编辑**可序列化子集**，不做画布拖拽、撤销重做与后端保存；说明见 [`docs/editor.md`](docs/editor.md)。

## 一个页面长什么样

```ts
const pageModel = {
  title: ['PageRuntime', '交易台账示例'],
  page: {
    name: 'ledger-demo',
    request: fetchLedger,           // 函数请求；也可以是 { url, method, requestPreProcess, ... }
    content: [
      {
        type: 'form',               // 查询表单
        columns: [
          { title: '产品', dataIndex: 'product', valueType: 'select', valueEnum: { /* ... */ } },
          { title: '关键字', dataIndex: 'keyword', valueType: 'text' },
        ],
      },
      {
        type: 'rowComponents',      // 操作按钮行
        left: [
          { type: 'EffectButton', text: '核对选中行', confirm: true, request: checkRows },
          { type: 'ModalButton', text: '查看示例说明', shellType: 'modal', page: { content: [/* 又是页面 */] } },
        ],
      },
      {
        type: 'table',              // ag-Grid 封装
        selectTable: true,
        defaultPageSize: 10,
        columns: [
          { title: '产品名称', dataIndex: 'product', width: 180 },
          { title: '名义金额', dataIndex: 'notional', format: 'NK2CNY', align: 'right' },
          { title: '状态', dataIndex: 'status', valueEnum: { active: '存续', closed: '已了结' } },
        ],
      },
    ],
  },
};
```

完整示例见 [`src/demo/App.tsx`](src/demo/App.tsx)。

## 它包含什么

- **ReportPage**：外层页面容器、Tabs、面包屑、`qiankun` 子应用边距适配；页面本身加载后自动请求，搜索、翻页、重置共用同一取数函数。响应兼容 `page` / `content` / 数组，总数兼容 `totalCount` / `totalElements`。
- **Report（内容渲染器）**：按 `content` 数组依次渲染；支持 `searchForm`（运行时里用 `type: 'form'`）、`table`、`descriptions`、`rowComponents`、`gridLayout`、`newCollapse`、`UploadButton`、`divider`、`node`。`gridLayout`、`newCollapse`、`ModalButton` 内部可以继续嵌套页面配置。
- **QuickRequest**：请求既可以是函数，也可以是对象；对象请求支持 `url`、`method`、`pathParams`、`requestPreProcess`（返回 `{ error: true }` 可直接短路）、`requestPostProcess` 和透传选项。默认用 `fetch`，`setRequestTransport()` 可替换成自己的客户端。
- **AgTable**：基于 ag-grid 27 的表格封装，分页、列格式化（`N2` / `NK2CNY` / `N2%` 等命名格式）、日期 / 数字 / 下拉单元格编辑器、行选择、批量处理、列操作。
- **行内动作**：`EffectButton`、`ModalButton`（弹窗 / 抽屉里继续渲染页面）、`ModalForm`、`DownloadExcel`、`DropdownButton`、`BatchHandling`、`UploadButton`、`Checkbox`、`Switch`、`Alert`、`ReactNode`。
- **类型协议**：`PageModelType` / `PageType` / `TableType` / `RowType` / `ModalButtonType` 等 TypeScript 类型，配置即文档。
- **页面级共享 Store**：每个 `ReportPage` 创建独立的 `PageStore`，通过 `PageStoreProvider` 注入整棵内容树；节点用 `usePageStore(selector)` / `usePageStoreActions()` 读写 `loading`、`dataSource`、`totalCount`、`paginationParams`、`searchFormData`、`gridApi`、`polling` 等状态。`RowComponents` 从最近的 store 读取上下文，demo 中的 `LedgerStoreStatus` 是无 props 的 store 消费者；嵌套的 `ReportPage` 各自持有独立 store，跨页面数据通过显式 props / `dataSource` 或各自请求接入，不使用 `parentProps` 透传。
- **可序列化配置与校验**：`validatePageConfig(config, { serializableOnly: true })` 提供结构化校验；`assertValidPageConfig` 抛出 `PageConfigValidationError`。配套 Draft 2020-12 JSON Schema 在 [`schema/page-runtime.schema.json`](schema/page-runtime.schema.json)，完整配置协议见 [`docs/config.md`](docs/config.md)。

更细的模块说明和取舍见 [`docs/design.md`](docs/design.md)。

## 目录

```
src/
  components/PageComponent/   抽出来的通用内核
    ReportPage/               页面容器、Tabs、内容渲染、类型协议
    QuickRequest/             请求双通道 + fetch 适配器
    AgTable/                  ag-grid 封装与单元格编辑器
    searchForm/               ProForm 查询表单
    RowComponents/            操作按钮行与动作分发
    ModalButton/ ModalForm/  弹窗 / 表单动作
    EffectButton/ UploadButton/ DownloadExcel/ DropdownButton/ BatchHandling/
    NewCollapse/ GridLayout/  嵌套页面与布局
    Operation/                表格操作列
    StoreContext.tsx          Zustand-backed 页面级 store、Provider、selector/actions hooks
    validation.ts             PageModel 结构校验 + 可序列化校验
  utils/                      format / uuid / authority / token 的本地通用实现
  demo/                       可运行的台账示例（含无 props 的 Store 消费者）
  editor/                     配置式编辑器 MVP（结构树、属性表单、预览、JSON 导入导出）
  tests/                      Vitest 单测 + Playwright Demo / Editor e2e
  schema/                     可序列化页面配置的 JSON Schema
  docs/                         demo 截图与设计说明
```

## 实现要点

- 请求层：`RequestTransport` 抽象网络发送，默认基于 `fetch`；`RequestOptions` 定义运行时需要的选项，`setRequestTransport()` 可替换为宿主已有的请求库或本地 mock；
- 表格层：基于 ag-grid 27 封装 `AgTable`，提供列加工、命名格式（BigNumber.js）、日期 / 数字 / 下拉编辑器、分页条和行选择；
- 样式与主题：Less Modules（`index.module.less`）适配 Vite，主题通过 antd `ConfigProvider` 接入；
- 上传鉴权：`UploadButton` 从可选的 `localStorage['page-runtime-token']` 读取 token，宿主可以按自己的登录态方案替换；
- 轮询：`pollingrequest` 通过 `ready` 条件控制 `useRequest`，未配置轮询时不执行空服务；
- 导出 `quickRquest`（保持原拼写）与正确拼写别名 `quickRequest`。
- 页面数据层：基于 Zustand 5 的 vanilla `createStore` 实现页面级 store，`StoreContext.tsx` 包装成 `createPageStore()`（`getState` / `subscribe` / `actions`）；React 侧用 Zustand 的 `useStore` + `useShallow` 暴露 `usePageStore(selector)`，对象 selector 自动浅比较，`PageStoreProvider` 只负责把当前页面的 store 实例放进 Context。`ReportPage` 创建并注入页面 store，`Report` 的数据/分页/查询/loading 以 store 为准，Tab 切换时重置上一页数据。旧的 `StoreProvider` / `useStore` / `useStoreDispatch` 导出以及 `parentProps` / `gridLayoutApi` 透传已移除；组件之间的运行时数据通过 store 或显式 props / 回调传递。
- 请求与动作：`QuickRequest` 保留函数/对象双通道；请求头按默认 → 调用选项 → 描述对象顺序合并。对象请求的 `pathParams`、`requestPreProcess`、`requestPostProcess` 只用于代码内联配置，可序列化配置仅允许 `{ url, method, headers... }` 等 JSON 字段。

## 设计思想

PageRuntime 的核心出发点：**把页面及其变化都当作数据来处理**。页面结构、组件描述、页面状态、业务数据、页面状态的变化和用户交互结果，都以数据表达；组件提前定义数据如何映射为界面，视图更新由运行时和组件完成，业务代码尽量不直接操作 UI。

- **页面结构是数据**：整页、Tabs、弹窗、栅格区块、折叠面板共用 `PageType`，`ModalButton.page` 里可以继续放页面配置。
- **组件按数据流方向与职责分三类**：纯展示组件只接收数据并渲染，不向上写入、不产生副作用；受控输入组件（表单组件）接收当前值用于展示，同时把用户输入向上传递（大部分表单组件两者兼具）；容器组件为其他组件提供展示容器（页面外壳、Tabs、栅格、折叠面板、弹窗外壳等），可以相互嵌套、递归组合出复杂页面。运行时负责把三类组件组合并接入页面数据。
- **请求和动作由运行时管理**：`request` / `requestList` / `pollingrequest`、搜索重置页码、响应形状兜底、`quickRquest` 前后置处理都在运行时里；`EffectButton`、`ModalButton` 等动作组件各自封装请求、loading、开关和提交，页面配置只描述要做什么。
- **UI 树与共享响应式数据层**：UI 从根节点向下展开成树，页面级 `PageStore` 已接入 `ReportPage` 与 `Report`；每个节点可以按 selector 订阅用到的数据切片、通过 action 修改，`RowComponents` 与自定义 `node` 组件不再依赖层层转发上下文。嵌套页面各自持有独立 store，跨页面通过显式 props / `dataSource`、请求和 `onFinish` 等回调协作。
- **最终形态**：UI 元数据和用户数据保存在后端，前端只保留通用运行时与组件库；提供可视化编辑器让不写代码的人也能生成、修改页面配置。当前版本已实现页面协议、请求层、表格、动作组件、页面级 store、可序列化配置校验与 JSON Schema，并附带配置式编辑器 MVP（只编辑可序列化子集）；后端元数据服务、完整画布拖拽编辑与版本管理尚未实现。

已知不足：嵌套页面与父页面之间没有隐式共享同一个 store，跨页面数据需要显式传递；`node` / 函数式 `request` 等代码内联扩展点不能进入可序列化配置；编辑器 MVP 只覆盖配置式编辑，不含画布拖拽、撤销重做、后端保存与版本管理；这些在 [`docs/design.md`](docs/design.md) 中有更详细的说明。

**背景与效果**：它来自内部项目中大量结构相似的 CRUD 页面——过去每个新页面复制旧页面再改，重复代码多，多人协作时页面风格与行为不一致，同类 bug 反复出现。接入引擎后，查询、分页、loading、弹窗、刷新和错误处理由运行时统一负责，页面文件主要描述字段、列、接口和特殊交互；TypeScript 类型与编辑器提示也让配置错误在编写期暴露。代价是共享底座的风险集中：底座出问题会影响所有页面，但修一次也会统一修复所有使用页面，因此核心测试和版本管理尤为重要。同功能示例的页面级代码量对比见 [`bench/README.md`](bench/README.md)（统一格式化后配置版 126 行 vs 手写版 203 行，物理行减少约 37.9%）；内部交易系统某复杂限额配置页的脱敏等价重写见 [`bench/risk-limit-config/README.md`](bench/risk-limit-config/README.md)（734 行 → 306 行，减少约 58.3%）。完整技术文章见 [PageRuntime：数据驱动的 React 页面引擎设计与实现](https://lishaozheli.github.io/portfolio/low-code-design.html)。

## 路线图

- [x] 页面级共享 store：`ReportPage` 注入、selector/actions、`RowComponents` 读取 store、Tab 切换清理；移除旧 `StoreProvider` / `useStore` / `useStoreDispatch` 与 `parentProps` / `gridLayoutApi` 兼容层
- [x] 可序列化配置与 JSON Schema：`schema/page-runtime.schema.json` + `validatePageConfig` / `assertValidPageConfig`（含 `serializableOnly`，适用于代码/AI 生成的 JSON 配置）；常用请求动作使用 `{ url, method }` 描述对象
- [x] 自动化测试：Vitest 覆盖请求双通道、store、校验器、编辑器辅助（4 文件 / 28 测试）；Playwright e2e 覆盖 Demo（查询/重置、嵌套 Drawer/Modal、概览、新建台账）与 Editor MVP（`npm run test:all`）
- [x] 正式配置文档：[`docs/config.md`](docs/config.md)
- [x] 配置式编辑器 MVP（`?mode=editor`）：递归结构树、属性表单、实时预览、可序列化校验、JSON 整页/单节点编辑、导入导出；不含画布拖拽、撤销重做、后端保存
- [ ] 后端页面元数据/用户数据存储、画布拖拽/撤销重做与版本管理（后端存储由宿主按配置 JSON 接入）
- [ ] 可选：拆分为可发布的 npm 子包（`@page-runtime/core`、`@page-runtime/ag-grid` 等）

## 测试

```bash
npm test          # Vitest：请求双通道 / PageStore / validatePageConfig / 编辑器辅助
npm run test:e2e  # Playwright：Demo + Editor e2e（自动启动 Vite dev server）
npm run test:e2e:editor  # 只跑编辑器 e2e
npm run test:all  # 单测 + e2e
npm run typecheck
npm run build
```

e2e 可通过 `BROWSER_PATH` 指定浏览器、`QA_OUT` 指定截图目录；核心演示同时验证共享 Store 状态（总数 / 关键字 / 页码）随查询、重置与新建台账同步；编辑器 e2e 验证结构树选择、属性编辑、列/内容/动作新增、嵌套页面编辑、实时预览和非法 JSON 校验反馈。

当前测试统计：4 个 Vitest 文件 / 28 个测试；`npm run test:e2e` 顺序跑 Demo 与 Editor 两套 Playwright e2e。

## License

MIT
