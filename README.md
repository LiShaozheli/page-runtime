# PageRuntime

用 JS/JSON 对象描述一个中后台页面：查询表单、操作按钮、表格、分页和弹窗，由同一个运行时渲染。PageRuntime 源于内部页面引擎 **PageComponent / ReportPage** 的通用内核，现以 MIT 许可开源，并附带一个可直接运行的离线示例。

![demo](docs/demo.png)

<p><img src="docs/nested-containers.png" alt="抽屉里的 GridLayout、NewCollapse 与更深一层 Modal" width="49%" /> <img src="docs/nested-tables.png" alt="明细页里的 Tabs 与嵌套表格" width="49%" /></p>

> PageRuntime 是一个轻量、无需可视化编辑器即可使用的 React 页面运行时：页面协议、请求适配、表格封装、动作组件和示例都在仓库内，适合希望用 React 代码掌控页面配置与扩展的团队。项目还在整理中，不是生产级框架，欢迎参考、试用和提意见。

## 快速开始

需要 Node.js 18+。

```bash
npm install
npm run dev        # http://127.0.0.1:5188
npm run typecheck  # tsc --noEmit
npm run build
```

Demo 使用内存里的 mock 数据和请求函数，不需要后端。现在它展示的是一个更完整的交易台账页面：

- **顶部 Tabs**：`台账列表` 与 `组合概览`，两个页签各有独立的 `request` 和内容配置；概览包含 `descriptions`、汇总 `table` 与 `newCollapse`。
- **台账列表**：按产品 / 策略类别 / 风险等级 / 状态 / 关键字查询和重置；`新建台账` 弹窗表单（校验必填项，提交后写入内存数据集并刷新列表，概览汇总也会随之变化）；`核对选中行` 异步按钮（带确认和 loading）；行勾选与分页；每行可打开 `查看明细` 抽屉。
- **多层嵌套**：
  - 点工具栏的 **`嵌套页面演示`**：`Drawer → Tabs → GridLayout（左列独立 request、右列 NewCollapse）→ 折叠面板里的 ModalButton → Modal`。
  - 点任意行的 **`查看明细`**：`Tabs → Drawer → Descriptions → GridLayout → NewCollapse → 嵌套 Table`；切到「持仓与流水」可看到两个由 `NewCollapse` 面板承载的嵌套表格（资产持仓、交易流水）。
- **右侧页面元数据**：面板由左侧 Demo 正在使用的 `PageModel` 直接序列化，可切换查看 `入口 PageModel`、`台账列表`、`组合概览`、`行明细 Drawer`、`嵌套演示 Drawer`；函数以 `ƒ 函数名()`、ReactNode 以 `<Component />` 标记，配置改动会即时反映到元数据。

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
    StoreContext.tsx          useReducer + 双 Context 的一个早期状态尝试（当前未接入主流程）
  utils/                      format / uuid / authority / token 的本地通用实现
  demo/                       可运行的台账示例
docs/                         demo 截图与设计说明
```

## 实现要点

- 请求层：`RequestTransport` 抽象网络发送，默认基于 `fetch`；`RequestOptions` 定义运行时需要的选项，`setRequestTransport()` 可替换为宿主已有的请求库或本地 mock；
- 表格层：基于 ag-grid 27 封装 `AgTable`，提供列加工、命名格式（BigNumber.js）、日期 / 数字 / 下拉编辑器、分页条和行选择；
- 样式与主题：Less Modules（`index.module.less`）适配 Vite，主题通过 antd `ConfigProvider` 接入；
- 上传鉴权：`UploadButton` 从可选的 `localStorage['page-runtime-token']` 读取 token，宿主可以按自己的登录态方案替换；
- 轮询：`pollingrequest` 通过 `ready` 条件控制 `useRequest`，未配置轮询时不执行空服务；
- 导出 `quickRquest`（保持原拼写）与正确拼写别名 `quickRequest`。

## 设计思想

PageRuntime 的核心出发点：**把页面及其变化都当作数据来处理**。页面结构、组件描述、页面状态、业务数据、页面状态的变化和用户交互结果，都以数据表达；组件提前定义数据如何映射为界面，视图更新由运行时和组件完成，业务代码尽量不直接操作 UI。

- **页面结构是数据**：整页、Tabs、弹窗、栅格区块、折叠面板共用 `PageType`，`ModalButton.page` 里可以继续放页面配置。
- **组件按数据流方向与职责分三类**：纯展示组件只接收数据并渲染，不向上写入、不产生副作用；受控输入组件（表单组件）接收当前值用于展示，同时把用户输入向上传递（大部分表单组件两者兼具）；容器组件为其他组件提供展示容器（页面外壳、Tabs、栅格、折叠面板、弹窗外壳等），可以相互嵌套、递归组合出复杂页面。运行时负责把三类组件组合并接入页面数据。
- **请求和动作由运行时管理**：`request` / `requestList` / `pollingrequest`、搜索重置页码、响应形状兜底、`quickRquest` 前后置处理都在运行时里；`EffectButton`、`ModalButton` 等动作组件各自封装请求、loading、开关和提交，页面配置只描述要做什么。
- **UI 树与共享响应式数据层**：UI 从根节点向下展开成树，数据沿树流动，但节点经常需要读取距离很远的其他节点的数据。当前 0.1.0 通过 `dataSource`、`parentProps`、ref 回调和页面配置中的重复拼装来实现，节点一多维护成本就上升；`StoreContext` 是一个未接入的雏形。目标模型是在 UI 树旁维护一个共享响应式数据层（实现为页面级响应式 store），每个节点按 selector 订阅用到的数据切片、通过 action 修改，数据变化后视图自动更新。
- **最终形态**：UI 元数据和用户数据保存在后端，前端只保留通用运行时与组件库；提供可视化编辑器让不写代码的人也能生成、修改页面配置。当前版本实现的是页面协议、请求层、表格与动作组件这些基础部分，后端元数据、可视化编辑与完整可序列化的动作模型尚未实现。

已知不足：跨节点数据流仍靠手工转发；`node` / 函数式 `request` 等扩展点削弱了配置约束；类型偏重、缺少自动化测试；这些在 [`docs/design.md`](docs/design.md) 中有更详细的说明。

**背景与效果**：它来自内部项目中大量结构相似的 CRUD 页面——过去每个新页面复制旧页面再改，重复代码多，多人协作时页面风格与行为不一致，同类 bug 反复出现。接入引擎后，查询、分页、loading、弹窗、刷新和错误处理由运行时统一负责，页面文件主要描述字段、列、接口和特殊交互；TypeScript 类型与编辑器提示也让配置错误在编写期暴露。代价是共享底座的风险集中：底座出问题会影响所有页面，但修一次也会统一修复所有使用页面，因此核心测试和版本管理尤为重要。同功能示例的页面级代码量对比见 [`bench/README.md`](bench/README.md)（统一格式化后配置版 126 行 vs 手写版 203 行，物理行减少约 37.9%）；内部交易系统某复杂限额配置页的脱敏等价重写见 [`bench/risk-limit-config/README.md`](bench/risk-limit-config/README.md)（734 行 → 306 行，减少约 58.3%）。完整技术文章见 [PageRuntime：数据驱动的 React 页面引擎设计与实现](https://lishaozheli.github.io/portfolio/low-code-design.html)。

## 路线图

- 把跨节点共享状态收成页面级 store（`StoreContext` 是早期尝试，还没接进 `ReportPage`）
- 把常用动作收敛为可序列化的 JSON 描述，支持页面元数据与用户数据后端存储、可视化编辑器和 JSON Schema 校验（含 AI 生成配置）
- 补齐自动化测试（当前验证方式是 `typecheck` + `build` + Playwright 手工脚本）
- 把页面配置整理成正式文档，并考虑 JSON Schema / AI 生成配置的校验场景

## License

MIT
