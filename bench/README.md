# 页面级代码量对比（示例）

为了给“使用 PageRuntime 能少写多少页面代码”一个可复核的参照，这里放了同一功能页面的两个实现：

- `config-page.tsx`：使用 PageRuntime，只写 `PageModelType` 配置（查询表单、操作按钮行、表格列）。
- `manual-page.tsx`：不使用 PageRuntime，用 React 18 + Ant Design 的 `Form` / `Table` / `Modal` / `Popconfirm` 手写同一页面。
- 两者共用 `mock.ts`：同一份 mock 数据与分页/筛选请求函数。

页面功能范围：产品 / 状态 / 关键字查询与重置、每页 10 行的分页、行选择、带确认的“核对选中行”（提示选中行数与名义金额合计）、“查看示例说明”弹窗。

## 运行测量

```bash
node bench/measure.mjs
```

测量口径：两个文件都用 Prettier 3 默认配置统一格式化；统计物理行数、非空且非注释（`//`、`/*`、`*`）代码行，以及页面文件中 `useState` / `useEffect` / `useMemo` / `useRef` / `useForm` 调用次数。

| 指标 | 配置版 `config-page.tsx` | 手写版 `manual-page.tsx` | 差异 |
| --- | ---: | ---: | --- |
| 物理行数 | 126 | 203 | 少 77 行（约 37.9%） |
| 代码行（非空非注释） | 122 | 191 | 少 69 行（约 36.1%） |
| hook / form 调用次数 | 0 | 10 | 手写版自行维护 |

手写版多出来的代码主要是：分页与 loading 状态、查询/重置/翻页的处理函数、选中行同步、弹窗开关、表格列渲染和格式化。配置版这部分由 `PageView` / `PageContent` / `AgTable` / `RowComponents` 承担。

## 口径与限制

- 只比较**页面级代码**。运行时内核另计：`src/components/PageComponent` 共 31 个 `.ts/.tsx` 文件、约 4,465 行（未去空行/注释），这是一次性投入，使用该引擎的页面越多，分摊越薄；单个页面若把内核也计入，总量不一定更少。
- `mock.ts`、构建配置、样式文件、第三方库代码不计入上述页面行数；开源仓库 `src/demo/App.tsx` 与这里的功能范围接近，但包含 demo 外壳和说明文案，因此基准用只保留页面描述的 `config-page.tsx`。
- 这是一个同功能示例的静态代码行测量，不代表历史内部项目的平均节省比例，也不用于推导开发工时。历史项目没有留下可复现的对照记录，页面越复杂、重复逻辑越多，节省的代码量越明显，但具体数值应结合自身项目测量。
- 手写版用的是 Ant Design `Table`，配置版是 ag-grid 封装 `AgTable`；两者表格库不同，比较的是“页面作者需要维护的代码量”，不是表格库性能或功能一一等价。两者均未使用单元测试，只有类型检查通过（`src` 范围）与手工阅读核对。

更复杂的真实页面重写对比（来自内部交易系统的限额配置页，脱敏重建）见 [`risk-limit-config/README.md`](risk-limit-config/README.md)：在相同 Prettier 3 格式化口径下，原页面 `index.tsx + constants.tsx` 为 734 物理行 / 729 代码行，PageRuntime 重写为 306 物理行 / 298 代码行（物理行数约少 58.3%，代码行约少 59.1%）。
