# PageDataPool 性能基准

> 本文记录 2026-12-19 在本机补充的第一轮性能测试：测试方法、实测数据、结论与还没覆盖的范围。数字是单机样本，不是 SLA；仓库不设置容易抖动的硬阈值，只保留可复现脚本供随时复测。

## 1. 测试入口

```bash
npm run bench          # 数据层：build:lib 后用 Node 直接测 PageDataPool
npm run perf:browser   # 浏览器端：Playwright + 本地 Chromium 跑 tests/perf.html
npm run perf           # 先数据层再浏览器端
```

- 数据层脚本：`bench/data-pool.perf.mjs`（不启动浏览器，测 Immer `produce` + Zustand 通知 + 订阅者回调）
- 浏览器端页面：`tests/perf.html` + `tests/perf-app.tsx`（真实 `ReportPage` + `AgTable` + `useDataPoolState` / `pool.update`）
- 浏览器端脚本：`tests/perf.e2e.mjs`（默认跑 1000 行与 5000 行；`PERF_ROWS=1000,5000,10000` 可改行数）

## 2. 测试环境与口径

- 机器：AMD Ryzen 7 9700X 8-Core · 31 GB RAM · Windows · Node v22.22.2
- 浏览器：Playwright 驱动的本机 Chromium（1440×1000，headless），Vite dev server
- 数据层：每个场景先预热，再采样；表中给平均耗时、p50、p95、最大耗时
- 浏览器端：页面显示 `行数=N` 的大表（6 列简单字段），每轮先预热 5 次，再采样 20 次；计时范围是**按钮事件处理开始 → Immer `update` → React 渲染 / DOM 提交到 layout effect**，不包含浏览器绘制、后端接口、网络与数据解析
- 首轮页面加载时间包含 Vite dev 首次编译，因此第一个行数看起来明显更长，只作参考，不代表 1000 行渲染比 5000 行慢

## 3. 数据层实测（`npm run bench`）

| 场景 | 迭代 | 平均 | p50 | p95 | 最大 |
|---|---:|---:|---:|---:|---:|
| 小页面树（5 节点）更新共享值 `root.values.customer` | 2000 | 0.0095 ms | 0.0062 ms | 0.0103 ms | 4.31 ms |
| 10000 行大表所在树，更新无关共享值 | 500 | 0.0133 ms | 0.0046 ms | 0.0062 ms | 4.07 ms |
| 10000 行大表，原地修改单行 `remark` | 300 | 0.0233 ms | 0.0121 ms | 0.0399 ms | 1.29 ms |
| 10000 行大表，一次性替换整个 `dataSource`（新数组已预构造） | 20 | 1.51 ms | 1.26 ms | 2.79 ms | 6.32 ms |
| 100 个 `pool.subscribe` 订阅者下的共享值更新 | 300 | 0.0064 ms | 0.0040 ms | 0.0103 ms | 0.14 ms |

正确性断言同时通过：

- 更新 `root.values.customer` 时，`nodes.root.state` 引用保持不变；
- 大表 `dataSource` 数组引用在无关更新后保持不变（所以页面运行时订阅者不会收到通知）；
- 修改一行后，旧快照仍保持原值，新数组引用变化；未修改的节点保持原引用；
- 100 个订阅者在每次更新各被调用一次；Immer 输出被冻结，旧状态没有被污染。

**解读**：Immer 的结构共享确实让“只改一个业务值”不触碰 10000 行数据；修改单行只重写路径上的对象；真正花时间的是整体替换 10000 行 dataSource（含新对象冻结/生成），约 1.5 ms 平均，仍很轻。平均耗时比 p50 高的一行是极少数 V8 抖动/GC 峰值拉高的。

## 4. 浏览器端实测（`PERF_ROWS=1000,5000,10000 npm run perf:browser`）

页面结构：根 `ReportPage` 的 `state.dataSource` 放 N 行（每行 6 个简单字段），Render 一个 `AgTable`（`height=420`、不分页、默认行虚拟化）+ 基准控制节点；一次 `pool.update(draft => ...)` 完成联动。

| 行数 | 场景 | 平均 | p95 |
|---:|---|---:|---:|
| 1000 | 更新共享值（不动 dataSource） | 1.19 ms | 1.5 ms |
| 1000 | 更新一行大表数据 | 2.55 ms | 3.3 ms |
| 1000 | 更新 100 行大表数据 | 2.43 ms | 2.8 ms |
| 5000 | 更新共享值 | 0.99 ms | 1.2 ms |
| 5000 | 更新一行 | 2.33 ms | 2.6 ms |
| 5000 | 更新 100 行 | 2.47 ms | 2.9 ms |
| 10000 | 更新共享值 | 1.01 ms | 1.2 ms |
| 10000 | 更新一行 | 2.69 ms | 3.1 ms |
| 10000 | 更新 100 行 | 2.60 ms | 2.9 ms |

所有行数都通过了功能检查：大表完整挂载进数据池、更新单行/100 行后备注在页面可读、共享值联动触发 React layout 提交、无 console/page error。

**解读**：

- 更新无关共享值时，耗时基本不随 1000 → 10000 行增长（约 1 ms），因为 `nodes.root.state` 的引用不变，运行时 store 的订阅者（包括 AgTable）不会被通知；只有真正订阅了 `root.values` 的节点重渲染。
- 修改大表的一行或 100 行会生成新 `dataSource`，AgTable 重渲染，但 AG Grid 只提交可视区域的 DOM，在这个简单 6 列场景下约 2.3–2.7 ms 到 layout effect；100 行批量与改一行差不多，说明主要成本是网格渲染层而非 Immer 数据层。
- 这个数据不含浏览器 paint / layout 后的帧时间，也不含复杂 cellRenderer、编辑态、大型表单或后端数据转换；那些场景需要单独测。

## 5. 已知风险与使用建议

1. **Selector 粒度决定重渲染范围**：`useDataPoolState((s) => s.nodes)` 会让组件订阅整棵树、任何节点变化都重渲染（`cross-level` Demo 的树面板就是这样，它只适合调试/节点少）；生产代码按需要读原始值和稳定引用，不要把 `nodes`、整个 `values` 对象到处广播。
2. **避免每次输入都替换整张表**：全量替换 10000 行 dataSource 在数据层约 1.5 ms，但复杂单元格/大量列时 AG Grid 的 re-render 成本会放大；优先按行/字段更新，或把未提交的编辑草稿放在单独字段里。
3. **一次 `pool.update` 做完一次业务变更**：当前页面运行时适配器在 `setDataSource`、`setLoading` 等逐次调用时会各触发一次 update/通知；React 18 的自动批处理会合并大部分事件/异步回调的渲染，但大数据量下仍建议动作层一次 update 改完必要字段。
4. **异步要分段**：先 `await` 请求，再 `pool.update`；不要把 draft 带进异步回调。
5. **性能不是功能测试的副产品**：这轮才补了第一套基准；后续如果新增复杂 cellRenderer、表单联动、树规模大幅增长，需要把对应场景加到 `tests/perf-app.tsx` 或基准脚本里复测。

## 6. 尚未覆盖

- React Profiler / 重渲染次数统计（目前只测端到端到 layout effect 的耗时）；
- 浏览器 paint 帧耗时、低端设备、移动端、Firefox/Safari；
- 复杂单元格（自定义 React cellRenderer、可编辑单元格）、大量列（50+）、超大行数（100k+）；
- 长数据链（一次更新跨 10+ 层级、同时触发多张表/多个表单）；
- 持久化 / 网络 / 服务端数据转换性能；
- 内存占用与长时间运行泄漏。
