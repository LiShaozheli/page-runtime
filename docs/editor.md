# 配置式编辑器 MVP

入口：启动 Demo 后访问 **`/?mode=editor`**，或点击 Demo 顶部的“打开配置编辑器 →”。

当前版本是**配置式编辑器 MVP**：面向 PageRuntime 的可序列化页面 JSON，做结构树 + 属性表单 + 实时预览，不做自由画布拖拽。

## 功能

- **递归结构树**：展示 `page`、`PageModel` 下的 Tabs 页面数组、`content` 项、`rowComponents` 的左右动作、`ModalButton.page` 嵌套页面、`gridLayout.colGroup[].page` 每个栅格列页面，以及 `newCollapse.data[].page` 每个折叠面板页面；点击任意节点选中。
- **属性表单**：
  - 页面：`name`、`title`、`dataIndex`、`request` 的 `url` / `method`；
  - `form` / `table` / `ModalForm`：列列表（编辑标题 / `dataIndex`、增删列），table 还支持标题、数据字段、默认分页；
  - `rowComponents`：分别添加左/右动作（`EffectButton` / `ModalButton` / `ModalForm`）；
  - `gridLayout`：列数、添加/删除栅格列（新列含一个默认可继续编辑的嵌套页面）；
  - `newCollapse`：添加/删除面板（面板本身可选中编辑 `title` / `defaultActive`，其下页面可继续添加内容）；
  - 动作：按钮文字、风格、确认开关（EffectButton）、弹层类型与标题（ModalButton）、可序列化 `request` 描述；
  - 内容节点：`divider` 无额外属性，`descriptions` 支持数据字段。
- **节点增删与排序**：页面选中的“添加内容项”、内容节点的“添加动作”、列/面板的增删；内容、动作、面板支持上移/下移/删除节点。
- **单节点 JSON（高级）**：右侧底部可编辑当前选中节点的完整 JSON 并应用；用于补充专用表单未覆盖的字段。
- **整页 JSON**：顶部切到 JSON 视图后编辑完整页面配置，“应用 JSON”会先跑 `validatePageConfig(config, { serializableOnly: true })`，不合法时保留原有效配置并显示带 `path` / `code` 的校验错误；支持导入文件、下载 `page-model.json`。
- **实时预览**：预览区直接用真实 `ReportPage` 渲染当前有效配置；编辑器挂载期间用本地 mock transport 响应 `/api/ledger` / `/api/ledger/check` 等请求（不访问网络），卸载时恢复原 transport。属性或结构改变后预览自动重绘。
- **调试与测试**：`tests/editor.test.ts` 覆盖示例配置可序列化校验、路径工具和预览 transport；`tests/editor.e2e.mjs` 覆盖入口、实时预览、属性/列编辑、添加内容与动作、嵌套页面选择、非法 JSON 反馈与重置。

## 边界与未实现

- 只编辑**可序列化子集**：不提供函数式 `request`、`node` / ReactNode 动作、`beforeOpen`、`pageRef` 等运行时函数的可视化编辑；这些仍属于代码内联配置。
- 不支持拖拽画布、拖拽排序、撤销/重做、多选、复制粘贴、快捷键；排序使用上移/下移按钮。
- 不支持编辑 `UploadButton` / `DownloadExcel` / `BatchHandling` 等复杂组件的全部属性；可通过 JSON 视图兜底（可序列化子集内）。
- 没有后端保存、版本、权限、协同与发布流程；当前通过下载/导入 JSON 交接。
- 页面 store 的 `gridApi` / `formRef` / `polling` 等运行时句柄不会进入配置编辑范围。

## 文件

- `src/editor/EditorApp.tsx`：编辑器布局、状态、预览、JSON 面板、树渲染；
- `src/editor/PropertyPanel.tsx`：按节点类型渲染常用属性表单与节点 JSON；
- `src/editor/sampleConfig.ts`：可序列化示例配置与离线预览 transport；
- `src/editor/tree.ts`：页面 / 内容 / 动作 / 面板递归结构树；
- `src/editor/paths.ts`：按路径读取、不可变更新、删除、数组移动；
- `src/editor/editor.css`：编辑器样式；
- 入口：`src/demo/main.tsx` 读取 `?mode=editor` 或 `#editor`，否则渲染原 Demo。
