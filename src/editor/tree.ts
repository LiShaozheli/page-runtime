import type { ActionConfig, PageConfig } from '../index';
import type { EditorPath } from './paths';

export type EditorNode = {
  path: EditorPath;
  label: string;
  kind: string;
  children?: EditorNode[];
};

function nestedPageNode(page: PageConfig | PageConfig[], path: EditorPath, label: string): EditorNode {
  if (Array.isArray(page)) {
    return {
      path,
      label: `${label}（Tabs）`,
      kind: 'page',
      children: page.map((item, index) => ({
        path: [...path, index],
        label: item.title ?? item.name ?? `页签 ${index + 1}`,
        kind: 'page',
        children: item.content.map((content, contentIndex) => contentNode(content, [...path, index, 'content', contentIndex])),
      })),
    };
  }
  return {
    path,
    label: page.title ?? page.name ?? label,
    kind: 'page',
    children: page.content.map((content, index) =>
      contentNode(content, [...path, 'content', index]),
    ),
  };
}

function actionNode(action: ActionConfig, path: EditorPath): EditorNode {
  const children: EditorNode[] = [];
  if (action.type === 'ModalButton') {
    children.push(nestedPageNode(action.page, [...path, 'page'], '弹窗页面'));
  }
  if (action.type === 'ModalForm') {
    children.push({
      path: [...path, 'columns'],
      label: `表单字段（${action.columns.length}）`,
      kind: 'fields',
    });
  }
  return {
    path,
    label: `${action.type}${typeof action.text === 'string' ? ` · ${action.text}` : ''}`,
    kind: 'action',
    children: children.length ? children : undefined,
  };
}

function contentNode(content: PageConfig['content'][number], path: EditorPath): EditorNode {
  const children: EditorNode[] = [];
  if (content.type === 'table') {
    content.columns.forEach((column, index) => {
      children.push({
        path: [...path, 'columns', index],
        label: String(column.title ?? column.dataIndex),
        kind: 'column',
        children: column.actions?.map((action, actionIndex) =>
          actionNode(action, [...path, 'columns', index, 'actions', actionIndex]),
        ),
      });
      // keep TypeScript aware that only action-bearing columns need children
      const last = children[children.length - 1];
      if (last && !last.children?.length) delete last.children;
    });
  }
  if (content.type === 'rowComponents') {
    (content.left ?? []).forEach((action, index) =>
      children.push(actionNode(action, [...path, 'left', index])),
    );
    (content.right ?? []).forEach((action, index) =>
      children.push(actionNode(action, [...path, 'right', index])),
    );
  }
  if (content.type === 'gridLayout') {
    content.columns.forEach((column, index) => {
      children.push(
        nestedPageNode(column.page, [...path, 'columns', index, 'page'], `栅格列 ${index + 1}`),
      );
    });
  }
  if (content.type === 'newCollapse') {
    content.panels.forEach((panel, index) => {
      children.push(
        nestedPageNode(panel.page, [...path, 'panels', index, 'page'], panel.title),
      );
    });
  }
  return {
    path,
    label: content.type === 'table' ? `表格 · ${content.columns.length} 列` : content.type,
    kind: 'content',
    children: children.length ? children : undefined,
  };
}

export function buildEditorTree(config: PageConfig | PageConfig[]): EditorNode[] {
  if (Array.isArray(config)) {
    return [
      {
        path: [],
        label: `Tabs（${config.length} 页）`,
        kind: 'page',
        children: config.map((item, index) =>
          nestedPageNode(item, [index], item.title ?? item.name ?? `页签 ${index + 1}`),
        ),
      },
    ];
  }
  const pageNode: EditorNode = {
    path: [],
    label: config.title ?? config.name ?? '页面',
    kind: 'page',
    children: config.content.map((content, index) =>
      contentNode(content, ['content', index]),
    ),
  };
  return [pageNode];
}
