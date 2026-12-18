# 配置式编辑器 MVP

入口：Demo URL 加 `?mode=editor` 或 `#editor`。

编辑器围绕“同一份可序列化配置”工作：

- **左侧结构树**：递归展示页面、content、表格列、工具条动作、行内动作、`ModalButton` 的嵌套页面；点击任意节点在右侧编辑该节点的 JSON。
- **中间预览**：直接渲染真实 `ReportPage`，通过 `transport={editorPreviewTransport}` 为当前预览运行时注入本地 preview transport（不访问外部接口、不修改全局 transport）；每次成功修改会通过 `revision` 重新挂载预览，让新的页面配置立即生效。多个编辑器实例 / 标签页之间互不干扰。
- **右侧属性 / 节点 JSON**：常见属性提供结构化表单（页面名称 / 标题、表单文案 / 可折叠、表格标题 / tableKey / dataKey / 默认分页 / 可选行 / 分页、列字段 / 标题 / 宽度 / 对齐、动作文本 / 标题 / buttonType / confirmText / shellType / refreshOnSuccess 等）；其余字段用节点 JSON 编辑。两者应用前都会用 `validatePageConfig(nextConfig, { serializableOnly: true })` 校验整份候选配置；非法输入保留原有效配置并显示路径、错误码与说明。
- **结构编辑与历史**：选中数组节点后可上移 / 下移 / 删除，页节点可添加分隔线、表格可添加列、`rowComponents` 可添加左 / 右侧动作、动作后可插入新动作；工具栏支持撤销 / 重做（基于配置快照）。
- **整页 JSON**：支持整页文本编辑、应用、还原文本、下载 JSON、导入文件、重置示例。

边界：这是配置式编辑器 MVP，不做画布拖拽、拖拽排序、多选复制、后端保存 / 版本 / 权限 / 协同。表单字段 / 列 / 动作的专用 UI 覆盖常用属性，复杂节点字段（如表达式、自定义 request 钩子、函数式 render）通过 JSON 编辑；撤销 / 重做是简单的整份配置快照栈。

文件：`src/editor/EditorApp.tsx`、`paths.ts`、`tree.ts`、`sampleConfig.ts`、`editor.css`；e2e 位于 `tests/editor.e2e.mjs`。
