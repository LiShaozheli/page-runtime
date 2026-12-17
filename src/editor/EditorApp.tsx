import { useLayoutEffect, useMemo, useState } from 'react';
import ReportPage from '../components/PageComponent/ReportPage';
import {
  getRequestTransport,
  setRequestTransport,
} from '../components/PageComponent/QuickRequest';
import {
  validatePageConfig,
  type PageConfigValidationResult,
} from '../components/PageComponent/validation';
import PropertyPanel from './PropertyPanel';
import {
  getAtPath,
  isPathValid,
  moveInArray,
  pathKey,
  removeAtPath,
  setAtPath,
  type EditorPath,
} from './paths';
import {
  createSampleEditorConfig,
  editorPreviewTransport,
} from './sampleConfig';
import {
  KIND_LABELS,
  buildEditorTree,
  firstPagePath,
  flattenTree,
  type EditorTreeNode,
} from './tree';
import './editor.css';

function createContentItem(type: string): any {
  switch (type) {
    case 'form':
      return {
        type: 'form',
        columns: [
          { title: '关键字', dataIndex: 'keyword', valueType: 'text' },
        ],
      };
    case 'table':
      return {
        type: 'table',
        title: '新表格',
        columns: [{ title: '名称', dataIndex: 'name' }],
      };
    case 'rowComponents':
      return { type: 'rowComponents', left: [], right: [] };
    case 'descriptions':
      return { type: 'descriptions', column: 1 };
    case 'divider':
      return { type: 'divider' };
    case 'gridLayout':
      return {
        type: 'gridLayout',
        columnCount: 2,
        colGroup: [
          { col: 12, page: { title: '左列', content: [{ type: 'divider' }] } },
          { col: 12, page: { title: '右列', content: [{ type: 'divider' }] } },
        ],
      };
    case 'newCollapse':
      return {
        type: 'newCollapse',
        data: [
          {
            title: '面板 1',
            defaultActive: true,
            page: { title: '面板内容', content: [{ type: 'divider' }] },
          },
        ],
      };
    default:
      return { type: 'divider' };
  }
}

function createAction(type: string): any {
  if (type === 'ModalButton') {
    return {
      type: 'ModalButton',
      text: '打开弹窗',
      shellType: 'modal',
      modalTitle: '弹窗标题',
      page: {
        name: 'new-modal',
        title: '弹窗页面',
        content: [{ type: 'divider' }],
      },
    };
  }
  if (type === 'ModalForm') {
    return {
      type: 'ModalForm',
      text: '弹窗表单',
      columns: [{ title: '名称', dataIndex: 'name', valueType: 'text' }],
      request: { url: '/api/ledger/save', method: 'POST' },
    };
  }
  return {
    type: 'EffectButton',
    text: '新按钮',
    buttonType: 'default',
    request: { url: '/api/ledger/check', method: 'POST' },
  };
}

function TreeItem({
  node,
  depth,
  selectedKey,
  onSelect,
}: {
  node: EditorTreeNode;
  depth: number;
  selectedKey: string;
  onSelect: (path: EditorPath) => void;
}) {
  const selected = pathKey(node.path) === selectedKey;
  return (
    <div className="editor-tree-branch">
      <button
        type="button"
        className={`editor-tree-node${selected ? ' is-selected' : ''}`}
        data-testid="tree-node"
        data-kind={node.kind}
        data-path={pathKey(node.path)}
        style={{ paddingLeft: 10 + depth * 14 }}
        onClick={() => onSelect(node.path)}
      >
        <span className={`editor-tree-kind editor-kind-${node.kind}`}>
          {KIND_LABELS[node.kind]}
        </span>
        <span className="editor-tree-label">{node.label}</span>
      </button>
      {node.children?.map((child) => (
        <TreeItem
          key={pathKey(child.path)}
          node={child}
          depth={depth + 1}
          selectedKey={selectedKey}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function ValidationPanel({ validation }: { validation: PageConfigValidationResult }) {
  return (
    <div
      className={`editor-validation ${validation.valid ? 'is-valid' : 'is-invalid'}`}
      data-testid="validation-panel"
    >
      <div className="editor-validation-title">
        {validation.valid
          ? '校验通过 · 可序列化配置'
          : `${validation.errors.length} 个校验错误`}
      </div>
      {!validation.valid && (
        <ul className="editor-issues">
          {validation.errors.slice(0, 8).map((issue, index) => (
            <li key={`${issue.path}-${index}`}>
              <code>{issue.path}</code>{' '}
              <span className="editor-issue-code">{issue.code}</span>{' '}
              {issue.message}
            </li>
          ))}
        </ul>
      )}
      {validation.warnings.length > 0 && (
        <div className="editor-warnings">
          {validation.warnings.slice(0, 3).map((issue, index) => (
            <span key={`${issue.path}-${index}`}>{issue.code}</span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function EditorApp() {
  const [config, setConfig] = useState<any>(() => createSampleEditorConfig());
  const [jsonText, setJsonText] = useState(() =>
    JSON.stringify(createSampleEditorConfig(), null, 2),
  );
  const [selectedPath, setSelectedPath] = useState<EditorPath>(['page']);
  const [viewMode, setViewMode] = useState<'visual' | 'json'>('visual');
  const [revision, setRevision] = useState(0);
  const [jsonError, setJsonError] = useState('');

  // Layout effect runs before child passive effects, so the preview's first
  // request already uses the editor mock transport instead of the real fetch.
  useLayoutEffect(() => {
    const previousTransport = getRequestTransport();
    setRequestTransport(editorPreviewTransport);
    return () => setRequestTransport(previousTransport);
  }, []);

  const tree = useMemo(() => buildEditorTree(config), [config]);
  const flatTree = useMemo(() => flattenTree(tree), [tree]);
  const selectedKey = pathKey(selectedPath);
  const selectedNode =
    flatTree.find((node) => pathKey(node.path) === selectedKey) || null;
  const selectedValue = selectedNode ? getAtPath(config, selectedNode.path) : undefined;
  const validation = useMemo(
    () => validatePageConfig(config, { serializableOnly: true }),
    [config],
  );

  const commit = (next: any, nextPath?: EditorPath) => {
    setConfig(next);
    setJsonText(JSON.stringify(next, null, 2));
    setJsonError('');
    setRevision((value) => value + 1);
    if (nextPath) {
      setSelectedPath(nextPath);
    } else if (!isPathValid(next, selectedPath)) {
      setSelectedPath(firstPagePath(next));
    }
  };

  const updateNode = (path: EditorPath, updater: (current: any) => any) => {
    commit(setAtPath(config, path, updater));
  };

  const removeNode = (path: EditorPath) => {
    const next = removeAtPath(config, path);
    let fallback: EditorPath | undefined;
    if (selectedNode?.kind === 'action' || selectedNode?.kind === 'collapsePanel' || selectedNode?.kind === 'content') {
      fallback = path.slice(0, -2);
    }
    if (!fallback || !isPathValid(next, fallback)) fallback = firstPagePath(next);
    commit(next, fallback);
  };

  const moveNode = (path: EditorPath, delta: number) => {
    const index = Number(path[path.length - 1]);
    const parentPath = path.slice(0, -1);
    const next = moveInArray(config, parentPath, index, delta);
    if (next === config) return;
    commit(next, [...parentPath, index + delta]);
  };

  const addContent = (type: string) => {
    if (selectedNode?.kind !== 'page' || !selectedValue) return;
    const existing = Array.isArray(selectedValue.content) ? selectedValue.content : [];
    const next = setAtPath(config, selectedPath, (current) => ({
      ...current,
      content: [
        ...(Array.isArray(current.content) ? current.content : []),
        createContentItem(type),
      ],
    }));
    commit(next, [...selectedPath, 'content', existing.length]);
  };

  const addAction = (side: 'left' | 'right', type: string) => {
    if (!selectedNode || selectedNode.kind !== 'content' || selectedValue?.type !== 'rowComponents') {
      return;
    }
    const existing = Array.isArray(selectedValue[side]) ? selectedValue[side] : [];
    const next = setAtPath(config, selectedPath, (current) => ({
      ...current,
      [side]: [
        ...(Array.isArray(current[side]) ? current[side] : []),
        createAction(type),
      ],
    }));
    commit(next, [...selectedPath, side, existing.length]);
  };

  const applyJson = () => {
    try {
      const parsed = JSON.parse(jsonText);
      const result = validatePageConfig(parsed, { serializableOnly: true });
      if (!result.valid) {
        setJsonError(
          result.errors
            .slice(0, 8)
            .map((issue) => `${issue.path} [${issue.code}] ${issue.message}`)
            .join('\n'),
        );
        return;
      }
      commit(parsed, firstPagePath(parsed));
      setViewMode('visual');
    } catch (error: any) {
      setJsonError(`JSON 解析失败：${error.message}`);
    }
  };

  const resetSample = () => {
    const fresh = createSampleEditorConfig();
    commit(fresh, firstPagePath(fresh));
    setViewMode('visual');
  };

  const downloadJson = () => {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'page-model.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importJsonFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validatePageConfig(parsed, { serializableOnly: true });
      if (!result.valid) {
        setJsonText(text);
        setViewMode('json');
        setJsonError(
          result.errors
            .slice(0, 8)
            .map((issue) => `${issue.path} [${issue.code}] ${issue.message}`)
            .join('\n'),
        );
        return;
      }
      commit(parsed, firstPagePath(parsed));
    } catch (error: any) {
      setJsonError(`JSON 解析失败：${error.message}`);
      setViewMode('json');
    }
  };

  const jsonPane = (
    <div className="editor-json-pane" data-testid="json-pane">
      <div className="editor-json-head">
        <div>
          <h3>完整页面 JSON</h3>
          <p>编辑后点击“应用 JSON”，只接受通过可序列化校验的配置。</p>
        </div>
        <div className="editor-json-actions">
          <button type="button" className="editor-btn editor-btn-primary" onClick={applyJson}>
            应用 JSON
          </button>
          <button type="button" className="editor-btn" onClick={downloadJson}>
            下载 JSON
          </button>
        </div>
      </div>
      <textarea
        className="editor-json-textarea"
        aria-label="完整页面 JSON"
        spellCheck={false}
        value={jsonText}
        onChange={(event) => setJsonText(event.target.value)}
      />
      {jsonError && (
        <pre className="editor-json-error" data-testid="json-error">
          {jsonError}
        </pre>
      )}
    </div>
  );

  return (
    <div className="editor-page">
      <header className="editor-header">
        <div>
          <span className="editor-eyebrow">PAGERUNTIME · EDITOR MVP</span>
          <h1>页面配置编辑器</h1>
          <p>结构树 + 属性表单 + 实时预览 + 可序列化校验 + JSON 导入导出</p>
        </div>
        <div className="editor-header-actions">
          <a className="editor-link" href="./">
            ← 返回 Demo
          </a>
        </div>
      </header>

      <div className="editor-toolbar">
        <div className="editor-mode-switch" role="group" aria-label="编辑视图">
          <button
            type="button"
            className={`editor-mode-btn${viewMode === 'visual' ? ' is-active' : ''}`}
            aria-pressed={viewMode === 'visual'}
            onClick={() => setViewMode('visual')}
          >
            可视化编辑
          </button>
          <button
            type="button"
            className={`editor-mode-btn${viewMode === 'json' ? ' is-active' : ''}`}
            aria-pressed={viewMode === 'json'}
            onClick={() => setViewMode('json')}
          >
            JSON
          </button>
        </div>
        <div className="editor-toolbar-actions">
          <button type="button" className="editor-btn" onClick={resetSample}>
            重置示例
          </button>
          <button type="button" className="editor-btn" onClick={downloadJson}>
            下载 JSON
          </button>
          <label className="editor-btn editor-btn-file">
            导入 JSON
            <input
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                void importJsonFile(file);
                event.target.value = '';
              }}
            />
          </label>
        </div>
        <div className="editor-toolbar-status">
          <span className={`editor-status-dot ${validation.valid ? 'is-valid' : 'is-invalid'}`} />
          {validation.valid ? '校验通过' : `${validation.errors.length} 个错误`}
        </div>
      </div>

      <div className="editor-body">
        <aside className="editor-sidebar">
          <div className="editor-sidebar-head">
            <h3>页面结构</h3>
            <span>{flatTree.length} 个节点</span>
          </div>
          <p className="editor-sidebar-hint">选中节点后，在右侧编辑属性。</p>
          <div className="editor-tree">
            {tree.length === 0 ? (
              <div className="editor-empty">当前配置没有可展示的页面节点。</div>
            ) : (
              tree.map((node) => (
                <TreeItem
                  key={pathKey(node.path)}
                  node={node}
                  depth={0}
                  selectedKey={selectedKey}
                  onSelect={(path) => setSelectedPath(path)}
                />
              ))
            )}
          </div>
        </aside>

        <main className="editor-canvas">
          {viewMode === 'visual' ? (
            <div className="editor-preview" data-testid="editor-preview">
              <div className="editor-preview-head">
                <h3>实时预览</h3>
                <span>本地 mock 数据 · 请求由编辑器预览 transport 响应</span>
              </div>
              <div className="editor-preview-body">
                {validation.valid ? (
                  <ReportPage key={revision} {...(config as any)} />
                ) : (
                  <div className="editor-preview-blocked">
                    当前配置未通过校验，修正后才会渲染预览。
                  </div>
                )}
              </div>
            </div>
          ) : (
            jsonPane
          )}
        </main>

        <aside className="editor-inspector">
          {viewMode === 'visual' ? (
            <PropertyPanel
              config={config}
              node={selectedNode}
              onUpdate={updateNode}
              onRemove={removeNode}
              onMove={moveNode}
              onAddContent={addContent}
              onAddAction={addAction}
            />
          ) : (
            <div className="editor-property">
              <div className="editor-empty">
                JSON 模式下请在中间编辑完整配置，点击“应用 JSON”后切回可视化预览。
              </div>
            </div>
          )}
          <ValidationPanel validation={validation} />
        </aside>
      </div>
    </div>
  );
}
