# 设计说明

这份说明讲三件事：这套引擎为什么会这样分层、一个页面在运行时里怎么跑起来、以及哪些地方我知道还没做好。

## 起点

内部版从 2021 年做到 2025 年，主要用在金融客户的定制中后台里。页面长得都差不多：上面查条件，中间看表格，上面一排按钮，点开弹窗填个表或者看个明细，偶尔上传、导出、批量处理。真正不同的地方在字段、接口、权限和少量定制交互。

如果每个页面都从零写，查询表单和分页、表格的联动、弹窗关闭后刷新列表、失败时给 message 提示，这些事会重复很多遍，而且每处细节都可能写偏。我当时的想法很具体：**把页面写成一份数据，让运行时负责把它变成界面和交互。**

## 数据怎么流

```
PageModelType
 ├─ title / pageStyle / ...
 └─ page: PageType | PageType[]
      ├─ request        ──▶ 页面加载 / 搜索 / 翻页 / 重置
      ├─ requestList    ──▶ Promise.all，多份数据
      ├─ pollingrequest ──▶ useRequest 轮询 + onChange
      └─ content[]
           ├─ form        ──▶ SearchForm（BetaSchemaForm）
           ├─ rowComponents ─▶ 一排动作：EffectButton / ModalButton / ...
           ├─ table       ──▶ AgTable（列 + 分页 + 行选择）
           ├─ gridLayout  ──▶ 每一列又是一个 ReportPage
           ├─ newCollapse ──▶ 折叠面板，里面还是页面
           └─ node        ──▶ ReactNode 或 (dataSource) => ReactNode
```

`ReportPage` 负责页面外壳和 Tabs，`Report` 负责一份 `PageType` 的内容与数据。`Report` 初始化时会扫描 `content`，找到第一个表单和表格：表单提交触发查询并把页码重置为 0，表格翻页只改分页参数，两者最后都落到同一个 `fetchData`。

请求返回的格式不完全统一，所以这里做了一层兜底：

- 列表：`data.page` / `data.content` / `data` 本身，取到数组为止
- 总数：`totalCount` / `totalElements`
- 表格的数据也可以由外部 `dataSource` 通过 `dataIndex` 切片，或者用 `requestList` 并行取回来

## 请求：函数与配置两条路

`QuickRequest` 的入口是 `quickRquest(request, arg, postRequestParams, option)`（原版就是这么拼的，另导出了 `quickRequest` 别名）。

- 如果 `request` 是函数：完全交给调用方，参数、请求库、错误处理都自己定。Demo 里的 `fetchLedger` 走的就是这条路。
- 如果 `request` 是对象：运行时按 `url` / `method` 走配置流程。`pathParams` 负责拼路径，`requestPreProcess` 改请求数据（返回 `{ error: true }` 就直接结束），`requestPostProcess` 改响应；其余字段透传给底层传输层。

传输层默认用 `fetch`，也可以调用 `setRequestTransport()` 换成自己的 axios / umi-request / mock 适配器。这样内核不再依赖某个项目的请求封装。

## 类型协议

`ReportPage/typing.d.ts` 里的类型是这份配置的“说明书”：

- `PageModelType`：`title`、`page`（单个或数组）、`dataSource`、`dataIndex`、`pageStyle` 等；`page` 是数组时渲染 Tabs。
- `PageType`：`request` / `requestList` / `pollingrequest`、`content` 等。
- `content` 是联合类型；每个组件类型的属性通过交叉类型接进来，由运行时接管的字段则用 `Omit` 去掉，比如 `TableType extends Omit<AgTableProps, 'loading' | 'rowData' | ...>`。
- `RowType` 用 `type` 做判别，对应 `EffectButton`、`ModalButton`、`ModalForm`、`UploadButton`、`downloadExcel` 等动作。
- `ModalButtonType` 用 `shellType: 'modal' | 'drawer'` 区分弹窗和抽屉，内部 `page` 再次是 `PageType | PageType[]`。

这些类型不总是好读，但写配置的时候 IDE 能提示字段，改错也能在编译期发现，省掉很多翻文档的时间。

## 组件分类

写这个引擎时我把组件分成三类：

- **展示组件**：数据进、界面出，不向上改东西。`AgTable` 的单元格、`ProDescriptions`、大部分的 `descriptions` 内容都是这一类。
- **受控输入组件**：`value` 进、`onChange` 出，既展示当前值又接受用户输入。查询表单、`ModalForm`、`Switch` 都属于这一类。
- **容器组件**：为其他组件提供展示容器，不承载具体业务语义，例如 `ReportPage`（页面外壳 / Tabs）、`GridLayout`、`NewCollapse`、`ModalButton`（Modal / Drawer 外壳）。容器可以相互嵌套，通过递归组合承载复杂页面。

运行时负责把这三类组件组合起来并接到同一份页面数据上：叶子组件尽量保持纯函数，容器只负责结构与嵌套，页面配置只关心数据从哪来、给谁用。

## 表单、表格和动作

- **查询表单**：`searchForm` 基于 `@ant-design/pro-components` 的 `BetaSchemaForm`。`columns` 里可以用 `valueType`、`fieldProps`、`valueEnum`、`request` 配出选择、日期、远程选项等字段。
- **表格**：`AgTable` 对 ag-grid 27 再包了一层，处理了：
  - 列定义加工：`format`（`N2`、`N4%100`、`NK2CNY` 等命名格式，内部用 BigNumber.js）、`valueEnum`、日期格式化
  - 行内编辑器：数字、下拉、日期
  - 分页条与 ag-grid 自带分页面板的同步
  - 行选择（`selectTable` 会在左侧固定一列 checkbox）
  - 批量处理、操作列与列宽自适应
- **行内动作**：`EffectButton` 把 `request` 包在自己的 loading 状态里，完成后可触发 `onFinish`；`ModalButton` 打开的是另一个 `ReportPage`，提交时用页面 ref 拿 `dataSource` 发请求；`DownloadExcel`、`DropdownButton`、`BatchHandling` 等动作也各自封装了自己的交互。
- **上下文**：嵌套页面通过 `parentProps` 数组接收上层的 `formRef`、`gridApi`、`formData` 等，`GridLayout` 会把祖先的上下文和自己的上下文拼起来继续往下传。

## 已知问题

有些设计是当时为了交付做的取舍，放到现在看并不理想：

1. **跨节点数据共享靠手传**：`parentProps`、ref、回调各自把数据往下递、把结果往上交。节点少的时候够用，页面一大就会出现重复代码；`StoreContext.tsx` 是当时写的一个 `useReducer` + 双 Context 的尝试，但最后没有接进主流程。
2. **业务特性容易渗进内核**：原版的 `CustomView` 直接调内部服务保存列视图，`UploadButton` 也读内部登录 token；这个开源版把 `CustomView` 去掉了，token 改成可选的 localStorage。以后加能力时要小心这条边界。
3. **配置和类型都比较重**：能覆盖很多场景，但第一次读源码的人要花时间搞清 `content` 联合类型和各种 `Omit`。
4. **缺少自动化测试和正式文档**：当前只验证了 `tsc --noEmit`、`vite build` 和一段 Playwright 交互脚本；这些还没有成为仓库里的测试用例。

## 接下来

- 页面级数据 store：节点按 selector 订阅、按 action 修改，替代一部分 `parentProps` 和 ref 的传递
- 补 Vitest / Playwright 测试，至少覆盖请求双通道、表单查询、分页、弹窗提交
- 把配置协议整理成文档，并尝试用 JSON Schema 校验 AI 生成的页面配置
- 视需要拆成可发布的 npm 包（`@page-runtime/core`、`@page-runtime/ag-grid` 等）
