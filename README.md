# PageRuntime

用 JS/JSON 对象描述一个中后台页面：查询表单、操作按钮、表格、分页和弹窗，由同一个运行时渲染。这个项目从我做内部页面引擎 **PageComponent / ReportPage** 时积累的代码里抽出来的通用内核，去掉了公司、客户和内部服务相关的部分，换成了标准 `fetch` 适配器，并补了一个能直接跑起来的示例。

![demo](docs/demo.png)

> 这个仓库是内部页面引擎的通用内核抽离版：去掉了业务页面和宿主专用依赖，保留页面协议、请求、表格与动作组件，并补了一个可运行的示例。项目还在整理中，不是生产级框架，欢迎参考、试用和提意见。

## 快速开始

需要 Node.js 18+。

```bash
npm install
npm run dev        # http://127.0.0.1:5188
npm run typecheck  # tsc --noEmit
npm run build
```

Demo 的接口是页面里的一个 mock 函数，不需要后端。可以试试：输入关键字搜索、勾选一行后点“核对选中行”、点“查看示例说明”打开嵌套页面。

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

## 和内部原版相比改了什么

- 请求客户端：内部版直接 import 了宿主封装的请求模块和 `umi-request`；这里改成通用 `fetch` 实现，类型也换成了自己的 `RequestOptions`。
- 删掉了 `CustomView`（原版依赖内部服务保存用户列视图），`rowComponents` 不再注入自定义视图。
- 删掉了内部 antd 前缀、公司业务 service、权限工具与登录 token 读取，改成可选的 `localStorage['page-runtime-token']` 与通用的 `isQiankunSlave()`。
- Less 文件改成 `*.module.less` 以适配 Vite；修复了没有 `pollingrequest` 时 `useRequest` 仍会执行导致报错的问题；去掉了调试日志。
- 保留了原版的拼写 `quickRquest`，另导出 `quickRequest` 作为正确拼写别名。

## 为什么这样设计

我当时的出发点是：**页面结构、页面状态、用户的交互，都可以看成数据的变化。** 组件提前写好“数据变成什么样、视图就长成什么样”，业务代码少去用回调直接改 UI。这套引擎里对应的几件事：

1. **页面是一份递归的数据**：整页、Tabs、弹窗、栅格区块共用 `PageType`，`ModalButton.page` 里还能继续放页面。
2. **请求和数据流是一等公民**：`request` / `requestList` / `pollingrequest`、搜索自动回第一页、响应形状兜底、`quickRquest` 的前后置处理，都在运行时里处理，页面配置只说明要什么。
3. **业务动作是组件，不是按钮加一串事件**：`EffectButton` 自己带请求和 loading，`ModalButton` 自己管开关和提交，`beforeOpen` 可以拦截。
4. **配置做默认，函数留例外**：`node` 可以是任意 `ReactNode`，也可以是拿 `dataSource` 返回节点的函数；请求可以是任意函数。配置化覆盖常见的 CRUD 页面，特殊交互仍然可以写 React。

也有没做好的地方：跨节点共享数据现在靠 `parentProps`、ref 和各自的回调，节点一多还是手工搭数据管道；`CustomView` 这类业务特性容易把内核跟宿主绑在一起；配置和类型叠多了以后学习成本不低。这些都在 `docs/design.md` 里写了。

## 路线图

- 把跨节点共享状态收成页面级 store（`StoreContext` 是早期尝试，还没接进 `ReportPage`）
- 补齐自动化测试（当前验证方式是 `typecheck` + `build` + Playwright 手工脚本）
- 把页面配置整理成正式文档，并考虑 JSON Schema / AI 生成配置的校验场景

## License

MIT
