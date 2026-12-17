# 配置式编辑器 MVP

入口：Demo URL 加 `?mode=editor` 或 `#editor`。

编辑器围绕“同一份可序列化配置”工作：

- **左侧结构树**：递归展示页面、content、表格列、工具条动作、行内动作、`ModalButton` 的嵌套页面；点击任意节点在右侧编辑该节点的 JSON。
- **中间预览**：直接渲染真实 `ReportPage`，使用本地 preview transport（不访问外部接口）；每次成功修改会通过 `revision` 重新挂载预览，让新的页面配置立即生效。
- **右侧属性 / 节点 JSON**：当前节点以 JSON 编辑，应用前用 `validatePageConfig(nextConfig, { serializableOnly: true })` 校验整份候选配置；非法输入保留原有效配置并显示路径、错误码与说明。
- **整页 JSON**：支持整页文本编辑、应用、还原文本、下载 JSON、导入文件、重置示例。

边界：这是配置式编辑器 MVP，不做画布拖拽、拖拽排序、撤销 / 重做、多选复制、后端保存 / 版本 / 权限 / 协同。所有表单字段的专用 UI 尚未穷举，复杂节点字段通过 JSON 编辑。

文件：`src/editor/EditorApp.tsx`、`paths.ts`、`tree.ts`、`sampleConfig.ts`、`editor.css`；e2e 位于 `tests/editor.e2e.mjs`。
