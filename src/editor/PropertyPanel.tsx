import { useEffect, useState } from 'react';
import type { EditorPath } from './paths';
import { getAtPath } from './paths';
import type { EditorTreeNode } from './tree';
import { CONTENT_TYPE_LABELS } from './tree';

type Props = {
  config: any;
  node: EditorTreeNode | null;
  onUpdate: (path: EditorPath, updater: (current: any) => any) => void;
  onRemove: (path: EditorPath) => void;
  onMove: (path: EditorPath, delta: number) => void;
  onAddContent: (type: string) => void;
  onAddAction: (side: 'left' | 'right', type: string) => void;
};

const ADD_CONTENT_TYPES = [
  'form',
  'table',
  'rowComponents',
  'descriptions',
  'divider',
  'gridLayout',
  'newCollapse',
];

const ACTION_ADD_TYPES = [
  { type: 'EffectButton', label: '异步按钮' },
  { type: 'ModalButton', label: '弹窗/抽屉' },
  { type: 'ModalForm', label: '弹窗表单' },
];

const REQUEST_ACTION_TYPES = new Set(['EffectButton', 'ModalButton', 'ModalForm', 'Switch']);

function isObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="editor-field">
      <span className="editor-field-label">{label}</span>
      {children}
    </label>
  );
}

function ColumnsEditor({
  columns,
  onChange,
}: {
  columns: any[];
  onChange: (next: any[]) => void;
}) {
  const update = (index: number, key: string, value: any) => {
    const next = columns.map((column, i) =>
      i === index ? { ...column, [key]: value } : column,
    );
    onChange(next);
  };
  const remove = (index: number) => {
    const next = columns.slice();
    next.splice(index, 1);
    onChange(next);
  };
  const add = () => {
    onChange([
      ...columns,
      {
        title: `字段 ${columns.length + 1}`,
        dataIndex: `field${columns.length + 1}`,
        valueType: 'text',
      },
    ]);
  };

  return (
    <div className="editor-subsection" data-testid="columns-editor">
      <div className="editor-subsection-head">
        <h4>列配置</h4>
        <button type="button" className="editor-btn editor-btn-small" onClick={add}>
          添加列
        </button>
      </div>
      {columns.length === 0 && <p className="editor-hint">暂无列，请至少添加一列。</p>}
      {columns.map((column, index) => (
        <div className="editor-column-row" key={index}>
          <input
            aria-label={`列 ${index + 1} 标题`}
            placeholder="标题"
            value={typeof column?.title === 'string' ? column.title : ''}
            onChange={(event) => update(index, 'title', event.target.value)}
          />
          <input
            aria-label={`列 ${index + 1} 字段`}
            placeholder="dataIndex"
            value={typeof column?.dataIndex === 'string' ? column.dataIndex : ''}
            onChange={(event) => update(index, 'dataIndex', event.target.value)}
          />
          <button
            type="button"
            className="editor-icon-btn"
            aria-label={`删除列 ${index + 1}`}
            disabled={columns.length <= 1}
            onClick={() => remove(index)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

function RequestEditor({
  request,
  onChange,
  onClear,
}: {
  request: any;
  onChange: (field: string, value: any) => void;
  onClear: () => void;
}) {
  if (typeof request === 'function') {
    return (
      <div className="editor-subsection">
        <h4>请求配置</h4>
        <p className="editor-hint">函数请求属于代码内联配置，可视化编辑器只编辑可序列化子集。</p>
      </div>
    );
  }
  const hasRequest = isObject(request);
  const url = hasRequest && typeof request.url === 'string' ? request.url : '';
  const method = hasRequest && typeof request.method === 'string' ? request.method : 'GET';
  return (
    <div className="editor-subsection" data-testid="request-editor">
      <div className="editor-subsection-head">
        <h4>请求配置</h4>
        {hasRequest && (
          <button type="button" className="editor-btn editor-btn-small" onClick={onClear}>
            清除请求
          </button>
        )}
      </div>
      <Field label="请求 URL">
        <input
          aria-label="请求 URL"
          placeholder="/api/ledger"
          value={url}
          onChange={(event) => onChange('url', event.target.value)}
        />
      </Field>
      <Field label="请求方法">
        <select
          aria-label="请求方法"
          value={method}
          disabled={!hasRequest}
          onChange={(event) => onChange('method', event.target.value)}
        >
          {['GET', 'POST', 'PUT', 'DELETE'].map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </Field>
      {!hasRequest && <p className="editor-hint">填写 URL 后启用请求。</p>}
    </div>
  );
}

export default function PropertyPanel({
  config,
  node,
  onUpdate,
  onRemove,
  onMove,
  onAddContent,
  onAddAction,
}: Props) {
  const path = node?.path || [];
  const value = node ? getAtPath(config, path) : undefined;
  const [nodeJson, setNodeJson] = useState('');
  const [nodeError, setNodeError] = useState('');

  useEffect(() => {
    setNodeJson(node ? JSON.stringify(value, null, 2) : '');
    setNodeError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path.join('/'), config]);

  if (!node || value === undefined) {
    return (
      <div className="editor-property" data-testid="property-panel">
        <div className="editor-empty">请选择左侧结构树里的页面、内容、动作或面板节点。</div>
      </div>
    );
  }

  const update = (updater: (current: any) => any) => onUpdate(path, updater);
  const updateField = (key: string, nextValue: any) => {
    update((current) => {
      const next = { ...current };
      if (nextValue === undefined || nextValue === '') {
        delete next[key];
      } else {
        next[key] = nextValue;
      }
      return next;
    });
  };
  const updateRequest = (field: string, nextValue: any) => {
    update((current) => {
      if (!isObject(current.request) && !nextValue) return current;
      const request = isObject(current.request)
        ? { ...current.request, method: current.request.method || 'GET' }
        : { method: 'GET' };
      if (nextValue === undefined) delete request[field];
      else request[field] = nextValue;
      return { ...current, request };
    });
  };
  const clearRequest = () => {
    update((current) => {
      const next = { ...current };
      delete next.request;
      return next;
    });
  };
  const jsonError = nodeError;

  const columns: any[] = Array.isArray(value.columns) ? value.columns : [];
  const updateColumns = (nextColumns: any[]) => {
    update((current) => ({ ...current, columns: nextColumns }));
  };

  const contentRequestAllowed =
    node.kind === 'page' ||
    (node.kind === 'action' && REQUEST_ACTION_TYPES.has(String(value.type)));

  const renderRequest = () => (
    <RequestEditor
      request={value.request}
      onChange={updateRequest}
      onClear={clearRequest}
    />
  );

  const applyNodeJson = () => {
    try {
      const parsed = JSON.parse(nodeJson);
      onUpdate(path, () => parsed);
      setNodeError('');
    } catch (error: any) {
      setNodeError(`节点 JSON 解析失败：${error.message}`);
    }
  };

  const renderColumns = () => (
    <ColumnsEditor columns={columns} onChange={updateColumns} />
  );

  const renderPage = () => (
    <>
      <Field label="页面名称">
        <input
          aria-label="页面名称"
          value={typeof value.name === 'string' ? value.name : ''}
          onChange={(event) => updateField('name', event.target.value)}
        />
      </Field>
      <Field label="页面标题">
        <input
          aria-label="页面标题"
          value={typeof value.title === 'string' ? value.title : ''}
          onChange={(event) => updateField('title', event.target.value)}
        />
      </Field>
      <Field label="页面数据字段（dataIndex）">
        <input
          aria-label="页面数据字段"
          value={typeof value.dataIndex === 'string' ? value.dataIndex : ''}
          onChange={(event) => updateField('dataIndex', event.target.value)}
        />
      </Field>
      {renderRequest()}
      <div className="editor-subsection">
        <h4>添加内容项</h4>
        <div className="editor-chip-grid">
          {ADD_CONTENT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className="editor-btn editor-btn-small"
              data-testid={`add-content-${type}`}
              onClick={() => onAddContent(type)}
            >
              添加{CONTENT_TYPE_LABELS[type] || type}
            </button>
          ))}
        </div>
      </div>
    </>
  );

  const renderContent = () => {
    const type = String(value.type || '');
    if (type === 'form') return renderColumns();
    if (type === 'table') {
      return (
        <>
          <Field label="表格标题">
            <input
              aria-label="表格标题"
              value={typeof value.title === 'string' ? value.title : ''}
              onChange={(event) => updateField('title', event.target.value)}
            />
          </Field>
          <Field label="表格数据字段（dataIndex）">
            <input
              aria-label="表格数据字段"
              value={typeof value.dataIndex === 'string' ? value.dataIndex : ''}
              onChange={(event) => updateField('dataIndex', event.target.value)}
            />
          </Field>
          <Field label="默认分页">
            <select
              aria-label="默认分页"
              value={value.defaultPageSize || 10}
              onChange={(event) => updateField('defaultPageSize', Number(event.target.value))}
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size} 条/页
                </option>
              ))}
            </select>
          </Field>
          {renderColumns()}
        </>
      );
    }
    if (type === 'descriptions') {
      return (
        <Field label="描述数据字段（dataIndex）">
          <input
            aria-label="描述数据字段"
            value={typeof value.dataIndex === 'string' ? value.dataIndex : ''}
            onChange={(event) => updateField('dataIndex', event.target.value)}
          />
        </Field>
      );
    }
    if (type === 'rowComponents') {
      return (
        <>
          {(['left', 'right'] as const).map((side) => (
            <div className="editor-subsection" key={side}>
              <h4>{side === 'left' ? '左侧动作' : '右侧动作'}</h4>
              <p className="editor-hint">
                当前 {Array.isArray(value[side]) ? value[side].length : 0} 个动作，可在左侧结构树中选择并编辑。
              </p>
              <div className="editor-chip-grid">
                {ACTION_ADD_TYPES.map((action) => (
                  <button
                    key={action.type}
                    type="button"
                    className="editor-btn editor-btn-small"
                    data-testid={`add-action-${side}-${action.type}`}
                    onClick={() => onAddAction(side, action.type)}
                  >
                    添加{action.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      );
    }
    if (type === 'gridLayout') {
      const colGroup: any[] = Array.isArray(value.colGroup) ? value.colGroup : [];
      return (
        <>
          <Field label="栅格列数">
            <select
              aria-label="栅格列数"
              value={value.columnCount || 1}
              onChange={(event) => updateField('columnCount', Number(event.target.value))}
            >
              {[1, 2, 3, 4].map((count) => (
                <option key={count} value={count}>
                  {count} 列
                </option>
              ))}
            </select>
          </Field>
          <div className="editor-subsection">
            <div className="editor-subsection-head">
              <h4>栅格列（{colGroup.length}）</h4>
              <button
                type="button"
                className="editor-btn editor-btn-small"
                onClick={() =>
                  update((current) => ({
                    ...current,
                    colGroup: [
                      ...(Array.isArray(current.colGroup) ? current.colGroup : []),
                      {
                        col: Math.floor(24 / (current.columnCount || 1)),
                        page: { content: [{ type: 'divider' }] },
                      },
                    ],
                  }))
                }
              >
                添加栅格列
              </button>
            </div>
            <p className="editor-hint">每个栅格列里的嵌套页面都在左侧结构树中，可继续编辑其内容。</p>
            {colGroup.length > 1 &&
              colGroup.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  className="editor-btn editor-btn-small"
                  aria-label={`删除栅格列 ${index + 1}`}
                  onClick={() =>
                    update((current) => {
                      const next = [...current.colGroup];
                      next.splice(index, 1);
                      return { ...current, colGroup: next };
                    })
                  }
                >
                  删除栅格列 {index + 1}
                </button>
              ))}
          </div>
        </>
      );
    }
    if (type === 'newCollapse') {
      const panels: any[] = Array.isArray(value.data) ? value.data : [];
      return (
        <div className="editor-subsection">
          <div className="editor-subsection-head">
            <h4>折叠面板（{panels.length}）</h4>
            <button
              type="button"
              className="editor-btn editor-btn-small"
              onClick={() =>
                update((current) => ({
                  ...current,
                  data: [
                    ...(Array.isArray(current.data) ? current.data : []),
                    {
                      title: `面板 ${(current.data?.length || 0) + 1}`,
                      defaultActive: true,
                      page: { content: [{ type: 'divider' }] },
                    },
                  ],
                }))
              }
            >
              添加折叠面板
            </button>
          </div>
          <p className="editor-hint">在左侧结构树中选择“面板”节点可编辑标题，选择其下的页面可继续添加内容。</p>
          {panels.map((panel, index) => (
            <div className="editor-list-row" key={index}>
              <span>{typeof panel?.title === 'string' ? panel.title : `面板 ${index + 1}`}</span>
              {panels.length > 1 && (
                <button
                  type="button"
                  className="editor-icon-btn"
                  aria-label={`删除面板 ${index + 1}`}
                  onClick={() =>
                    update((current) => {
                      const next = [...current.data];
                      next.splice(index, 1);
                      return { ...current, data: next };
                    })
                  }
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      );
    }
    if (type === 'divider') {
      return <p className="editor-hint">分隔线节点没有额外属性。</p>;
    }
    if (type === 'node') {
      return (
        <p className="editor-hint">
          <code>node</code> 自定义节点不属于可序列化子集，请使用 JSON 视图或代码内联配置。
        </p>
      );
    }
    return (
      <p className="editor-hint">
        当前内容类型没有专用表单，可在下方“节点 JSON”或整体 JSON 视图中编辑其余属性。
      </p>
    );
  };

  const renderAction = () => {
    const type = String(value.type || '');
    return (
      <>
        <Field label="按钮文字">
          <input
            aria-label="按钮文字"
            value={typeof value.text === 'string' ? value.text : ''}
            onChange={(event) => updateField('text', event.target.value)}
          />
        </Field>
        <Field label="按钮风格">
          <select
            aria-label="按钮风格"
            value={value.buttonType || 'default'}
            onChange={(event) => updateField('buttonType', event.target.value)}
          >
            {['default', 'primary', 'link', 'text'].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>
        {type === 'EffectButton' && (
          <label className="editor-check">
            <input
              type="checkbox"
              aria-label="点击前确认"
              checked={Boolean(value.confirm)}
              onChange={(event) => updateField('confirm', event.target.checked)}
            />
            <span>点击前弹出确认</span>
          </label>
        )}
        {type === 'ModalButton' && (
          <>
            <Field label="弹层类型">
              <select
                aria-label="弹层类型"
                value={value.shellType || 'modal'}
                onChange={(event) => updateField('shellType', event.target.value)}
              >
                <option value="modal">modal</option>
                <option value="drawer">drawer</option>
              </select>
            </Field>
            <Field label="弹层标题">
              <input
                aria-label="弹层标题"
                value={typeof value.modalTitle === 'string' ? value.modalTitle : ''}
                onChange={(event) => updateField('modalTitle', event.target.value)}
              />
            </Field>
          </>
        )}
        {type === 'ModalForm' && renderColumns()}
      </>
    );
  };

  const renderCollapsePanel = () => (
    <>
      <Field label="面板标题">
        <input
          aria-label="面板标题"
          value={typeof value.title === 'string' ? value.title : ''}
          onChange={(event) => updateField('title', event.target.value)}
        />
      </Field>
      <label className="editor-check">
        <input
          type="checkbox"
          aria-label="默认展开"
          checked={Boolean(value.defaultActive)}
          onChange={(event) => updateField('defaultActive', event.target.checked)}
        />
        <span>默认展开</span>
      </label>
    </>
  );

  return (
    <div className="editor-property" data-testid="property-panel">
      <div className="editor-property-head">
        <span className={`editor-kind editor-kind-${node.kind}`}>{node.kind}</span>
        <h3>{node.label}</h3>
      </div>
      <div className="editor-property-actions">
        {typeof path[path.length - 1] === 'number' && (
          <>
            <button type="button" className="editor-btn editor-btn-small" onClick={() => onMove(path, -1)}>
              上移
            </button>
            <button type="button" className="editor-btn editor-btn-small" onClick={() => onMove(path, 1)}>
              下移
            </button>
          </>
        )}
        {node.kind !== 'page' && (
          <button
            type="button"
            className="editor-btn editor-btn-small editor-btn-danger"
            data-testid="remove-node"
            onClick={() => onRemove(path)}
          >
            删除节点
          </button>
        )}
      </div>

      <div className="editor-property-body">
        {node.kind === 'page' && renderPage()}
        {node.kind === 'content' && renderContent()}
        {node.kind === 'action' && (
          <>
            {renderAction()}
            {contentRequestAllowed && renderRequest()}
          </>
        )}
        {node.kind === 'collapsePanel' && renderCollapsePanel()}

        {node.kind === 'action' && !contentRequestAllowed && (
          <p className="editor-hint">该动作类型没有可序列化的 request 字段。</p>
        )}

        <div className="editor-subsection editor-node-json">
          <h4>节点 JSON（高级）</h4>
          <textarea
            aria-label="节点 JSON"
            rows={7}
            value={nodeJson}
            onChange={(event) => setNodeJson(event.target.value)}
            spellCheck={false}
          />
          {jsonError && <p className="editor-error-text">{jsonError}</p>}
          <button type="button" className="editor-btn editor-btn-small" onClick={applyNodeJson}>
            应用节点 JSON
          </button>
        </div>
      </div>
    </div>
  );
}
