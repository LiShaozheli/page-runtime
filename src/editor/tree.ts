import type { EditorPath } from './paths';

export type EditorTreeNodeKind = 'page' | 'content' | 'action' | 'collapsePanel';

export type EditorTreeNode = {
  path: EditorPath;
  kind: EditorTreeNodeKind;
  label: string;
  meta?: string;
  children?: EditorTreeNode[];
};

export const KIND_LABELS: Record<EditorTreeNodeKind, string> = {
  page: '页面',
  content: '内容',
  action: '动作',
  collapsePanel: '面板',
};

export const CONTENT_TYPE_LABELS: Record<string, string> = {
  form: '表单',
  table: '表格',
  descriptions: '描述列表',
  rowComponents: '操作行',
  gridLayout: '栅格布局',
  newCollapse: '折叠面板',
  UploadButton: '上传按钮',
  divider: '分隔线',
  node: '自定义节点',
};

export const ACTION_TYPE_LABELS: Record<string, string> = {
  EffectButton: '异步按钮',
  ModalButton: '弹窗/抽屉',
  ModalForm: '弹窗表单',
  downloadExcel: '导出 Excel',
  uploadButton: '上传',
  UploadButton: '上传',
  BatchHandling: '批量处理',
  dropdownButton: '下拉按钮',
  alert: '提示条',
  Switch: '开关',
  Checkbox: '多选',
  ReactNode: '自定义节点',
};

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function pageLabel(page: any, fallback: string): string {
  return textOf(page?.title) || textOf(page?.name) || fallback;
}

function pageNodes(pageField: any, basePath: EditorPath, fallback: string): EditorTreeNode[] {
  if (Array.isArray(pageField)) {
    return pageField.map((page, index) =>
      pageNode(page, [...basePath, index], `${fallback} ${index + 1}`),
    );
  }
  if (pageField && typeof pageField === 'object') {
    return [pageNode(pageField, basePath, fallback)];
  }
  return [];
}

function pageNode(page: any, path: EditorPath, fallback: string): EditorTreeNode {
  return {
    path,
    kind: 'page',
    label: pageLabel(page, fallback),
    meta: textOf(page?.name) || undefined,
    children: Array.isArray(page?.content)
      ? page.content.map((item: any, index: number) =>
          contentNode(item, [...path, 'content', index], index),
        )
      : [],
  };
}

function contentNode(item: any, path: EditorPath, index: number): EditorTreeNode {
  const type = textOf(item?.type) || 'unknown';
  const label =
    type === 'table'
      ? `表格 · ${textOf(item?.title) || textOf(item?.dataIndex) || '未命名'}`
      : `${CONTENT_TYPE_LABELS[type] || type}${index >= 0 ? ` #${index + 1}` : ''}`;
  const children: EditorTreeNode[] = [];

  if (type === 'rowComponents') {
    (['left', 'right'] as const).forEach((side) => {
      const actions = Array.isArray(item?.[side]) ? item[side] : [];
      actions.forEach((action: any, actionIndex: number) => {
        children.push(
          actionNode(
            action,
            [...path, side, actionIndex],
            `${side === 'left' ? '左' : '右'}动作`,
          ),
        );
      });
    });
  }

  if (type === 'gridLayout' && Array.isArray(item?.colGroup)) {
    item.colGroup.forEach((col: any, colIndex: number) => {
      children.push(
        ...pageNodes(col?.page, [...path, 'colGroup', colIndex, 'page'], `栅格列 ${colIndex + 1}`),
      );
    });
  }

  if (type === 'newCollapse' && Array.isArray(item?.data)) {
    item.data.forEach((panel: any, panelIndex: number) => {
      const panelPath = [...path, 'data', panelIndex];
      children.push({
        path: panelPath,
        kind: 'collapsePanel',
        label: textOf(panel?.title) || `面板 ${panelIndex + 1}`,
        children: pageNodes(panel?.page, [...panelPath, 'page'], `面板 ${panelIndex + 1}`),
      });
    });
  }

  return { path, kind: 'content', label, meta: item?.dataIndex ? `dataIndex: ${item.dataIndex}` : undefined, children };
}

function actionNode(action: any, path: EditorPath, fallback: string): EditorTreeNode {
  const type = textOf(action?.type) || 'unknown';
  const label = `${ACTION_TYPE_LABELS[type] || type}${textOf(action?.text) ? ` · ${action.text}` : ''}`;
  const children: EditorTreeNode[] = [];
  if (type === 'ModalButton' && action?.page) {
    children.push(...pageNodes(action.page, [...path, 'page'], `${fallback}页面`));
  }
  return { path, kind: 'action', label, meta: type, children };
}

export function buildEditorTree(config: any): EditorTreeNode[] {
  if (!config || typeof config !== 'object') return [];
  return pageNodes(config.page, ['page'], '页面');
}

export function flattenTree(nodes: EditorTreeNode[]): EditorTreeNode[] {
  const result: EditorTreeNode[] = [];
  const walk = (list: EditorTreeNode[]) => {
    list.forEach((node) => {
      result.push(node);
      if (node.children?.length) walk(node.children);
    });
  };
  walk(nodes);
  return result;
}

export function firstPagePath(config: any): EditorPath {
  const firstPage = flattenTree(buildEditorTree(config)).find((node) => node.kind === 'page');
  return firstPage?.path || ['page'];
}
