import {
  Alert,
  Button,
  Card,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
  message,
} from 'antd';
import type { FC, ReactNode } from 'react';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ReportPage,
  getRequestTransport,
  setRequestTransport,
  validatePageConfig,
} from '../index';
import type { ActionConfig, PageConfig } from '../index';
import {
  getAtPath,
  moveInArray,
  pathKey,
  removeAtPath,
  setAtPath,
} from './paths';
import type { EditorPath } from './paths';
import { createSampleConfig, editorPreviewTransport } from './sampleConfig';
import { buildEditorTree } from './tree';
import type { EditorNode } from './tree';
import './editor.css';

const { TextArea } = Input;

const NEW_ACTION: ActionConfig = {
  type: 'EffectButton',
  text: '新动作',
  request: { url: '/api/editor-check', method: 'POST' },
};

const BUTTON_TYPES = [
  { label: 'link', value: 'link' },
  { label: 'primary', value: 'primary' },
  { label: 'default', value: 'default' },
  { label: 'text', value: 'text' },
  { label: 'dashed', value: 'dashed' },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function textValue(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function TreeNode({
  node,
  selected,
  onSelect,
}: {
  node: EditorNode;
  selected: string;
  onSelect: (path: EditorPath) => void;
}) {
  const active = pathKey(node.path) === selected;
  return (
    <div>
      <button
        type="button"
        className={`editor-tree-node${active ? ' active' : ''}`}
        onClick={() => onSelect(node.path)}
        data-testid={`tree-${node.kind}`}
      >
        {node.label}
      </button>
      {node.children ? (
        <div className="editor-tree-children">
          {node.children.map((child) => (
            <TreeNode
              key={`${pathKey(child.path)}-${child.label}`}
              node={child}
              selected={selected}
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="editor-field">
      <span className="editor-field-label">{label}</span>
      {children}
    </label>
  );
}

export const EditorApp: FC = () => {
  const [config, setConfig] = useState<PageConfig>(() => createSampleConfig());
  const [past, setPast] = useState<PageConfig[]>([]);
  const [future, setFuture] = useState<PageConfig[]>([]);
  const [selectedPath, setSelectedPath] = useState<EditorPath>([]);
  const [viewMode, setViewMode] = useState<'visual' | 'json'>('visual');
  const [revision, setRevision] = useState(0);
  const [nodeJson, setNodeJson] = useState('');
  const [nodeError, setNodeError] = useState<string | null>(null);
  const [wholeJson, setWholeJson] = useState('');
  const [wholeError, setWholeError] = useState<string | null>(null);

  const validation = useMemo(
    () => validatePageConfig(config, { serializableOnly: true }),
    [config],
  );
  const tree = useMemo(() => buildEditorTree(config), [config]);
  const selectedNode = useMemo(
    () => getAtPath(config, selectedPath),
    [config, selectedPath],
  );
  const selectedKey = pathKey(selectedPath);
  const nodeType =
    isRecord(selectedNode) && typeof selectedNode.type === 'string'
      ? selectedNode.type
      : undefined;
  const isPageNode = isRecord(selectedNode) && Array.isArray(selectedNode.content);
  const isColumnNode =
    isRecord(selectedNode) &&
    typeof selectedNode.dataIndex === 'string' &&
    !nodeType &&
    !isPageNode;
  const lastKey = selectedPath[selectedPath.length - 1];
  const parentArrayPath = selectedPath.slice(0, -1);
  const parentArray = getAtPath(config, parentArrayPath);
  const isArrayItem = typeof lastKey === 'number' && Array.isArray(parentArray);
  const parentIsActionList =
    isArrayItem &&
    ['actions', 'left', 'right'].includes(String(parentArrayPath[parentArrayPath.length - 1]));

  useEffect(() => {
    setNodeJson(JSON.stringify(selectedNode, null, 2));
    setNodeError(null);
  }, [config, selectedPath, selectedNode]);

  useEffect(() => {
    if (viewMode === 'json') {
      setWholeJson(JSON.stringify(config, null, 2));
      setWholeError(null);
    }
  }, [config, viewMode]);

  // Install the preview transport before the child ReportPage effects run.
  useLayoutEffect(() => {
    const previous = getRequestTransport();
    setRequestTransport(editorPreviewTransport);
    return () => setRequestTransport(previous);
  }, []);

  const commitConfig = (nextConfig: PageConfig) => {
    setPast((items) => [...items, config]);
    setFuture([]);
    setConfig(nextConfig);
    setRevision((value) => value + 1);
  };

  const applyCandidate = (
    candidate: unknown,
    path: EditorPath,
    errorSetter: (value: string | null) => void,
  ): boolean => {
    const nextConfig = (
      path.length === 0 ? candidate : setAtPath(config, path, candidate)
    ) as PageConfig;
    const nextValidation = validatePageConfig(nextConfig, { serializableOnly: true });
    if (!nextValidation.valid) {
      const first = nextValidation.issues.find((issue) => issue.severity === 'error');
      errorSetter(
        `${first?.path ?? '$'}: ${first?.code ?? 'INVALID'} ${first?.message ?? '配置不合法'}`,
      );
      return false;
    }
    errorSetter(null);
    commitConfig(nextConfig);
    return true;
  };

  const applyNodeJson = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(nodeJson);
    } catch (error) {
      setNodeError(`JSON 解析失败：${error instanceof Error ? error.message : '未知错误'}`);
      return;
    }
    applyCandidate(parsed, selectedPath, setNodeError);
  };

  const applyWholeJson = () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(wholeJson);
    } catch (error) {
      setWholeError(`JSON 解析失败：${error instanceof Error ? error.message : '未知错误'}`);
      return;
    }
    const result = validatePageConfig(parsed, { serializableOnly: true });
    if (!result.valid) {
      const first = result.issues.find((issue) => issue.severity === 'error');
      setWholeError(
        `${first?.path ?? '$'}: ${first?.code ?? 'INVALID'} ${first?.message ?? '配置不合法'}`,
      );
      return;
    }
    setWholeError(null);
    commitConfig(parsed as PageConfig);
  };

  const updateField = (field: string, value: unknown) => {
    if (!isRecord(selectedNode)) return;
    applyCandidate({ ...selectedNode, [field]: value }, selectedPath, setNodeError);
  };

  const updateArrayItem = (offset: -1 | 1) => {
    applyCandidate(moveInArray(config, selectedPath, offset), [], setNodeError);
    if (selectedPath.length) {
      const moved = [...selectedPath];
      const last = moved[moved.length - 1];
      if (typeof last === 'number') {
        moved[moved.length - 1] = last + offset;
        setSelectedPath(moved);
      }
    }
  };

  const deleteSelected = () => {
    if (selectedPath.length === 0) return;
    const next = removeAtPath(config, selectedPath) as PageConfig;
    if (applyCandidate(next, [], setNodeError)) {
      setSelectedPath(parentArrayPath);
    }
  };

  const addAction = (arrayPath: EditorPath) => {
    const existing = getAtPath(config, arrayPath);
    const list = Array.isArray(existing) ? existing : [];
    const index = list.length;
    if (applyCandidate([...list, NEW_ACTION], arrayPath, setNodeError)) {
      setSelectedPath([...arrayPath, index]);
    }
  };

  const addActionAfterSelected = () => {
    if (!isArrayItem || !Array.isArray(parentArray)) return;
    const index = Number(lastKey);
    const next = [...parentArray];
    next.splice(index + 1, 0, NEW_ACTION);
    if (applyCandidate(next, parentArrayPath, setNodeError)) {
      setSelectedPath([...parentArrayPath, index + 1]);
    }
  };

  const addDivider = () => {
    if (!isRecord(selectedNode)) return;
    const content = Array.isArray(selectedNode.content) ? selectedNode.content : [];
    applyCandidate([...content, { type: 'divider' }], [...selectedPath, 'content'], setNodeError);
  };

  const undo = () => {
    if (!past.length) return;
    const previous = past[past.length - 1];
    setPast((items) => items.slice(0, -1));
    setFuture((items) => [config, ...items]);
    setConfig(previous);
    setRevision((value) => value + 1);
    setNodeError(null);
    setWholeError(null);
  };

  const redo = () => {
    if (!future.length) return;
    const next = future[0];
    setFuture((items) => items.slice(1));
    setPast((items) => [...items, config]);
    setConfig(next);
    setRevision((value) => value + 1);
    setNodeError(null);
    setWholeError(null);
  };

  const reset = () => {
    setConfig(createSampleConfig());
    setPast([]);
    setFuture([]);
    setSelectedPath([]);
    setRevision((value) => value + 1);
    setNodeError(null);
    setWholeError(null);
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'page-config.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = validatePageConfig(parsed, { serializableOnly: true });
      if (!result.valid) {
        const first = result.issues.find((issue) => issue.severity === 'error');
        message.error(`${first?.path ?? '$'}: ${first?.message ?? '配置不合法'}`);
        return;
      }
      setConfig(parsed as PageConfig);
      setPast([]);
      setFuture([]);
      setSelectedPath([]);
      setRevision((value) => value + 1);
      message.success('已导入配置');
    } catch (error) {
      message.error(`导入失败：${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const errorCount = validation.issues.filter((issue) => issue.severity === 'error').length;

  const renderStructuredFields = (): ReactNode => {
    if (!isRecord(selectedNode)) return null;
    if (isPageNode) {
      return (
        <div className="editor-fields">
          <Field label="页面名称">
            <Input
              aria-label="页面名称"
              value={textValue(selectedNode.name)}
              onChange={(event) => updateField('name', event.target.value)}
            />
          </Field>
          <Field label="页面标题">
            <Input
              aria-label="页面标题"
              value={textValue(selectedNode.title)}
              onChange={(event) => updateField('title', event.target.value)}
            />
          </Field>
          <Space wrap>
            <Button onClick={addDivider}>添加分隔线</Button>
          </Space>
        </div>
      );
    }
    if (nodeType === 'form') {
      return (
        <div className="editor-fields">
          <Field label="提交按钮文字">
            <Input
              aria-label="提交按钮文字"
              value={textValue(selectedNode.submitText)}
              onChange={(event) => updateField('submitText', event.target.value)}
            />
          </Field>
          <Field label="重置按钮文字">
            <Input
              aria-label="重置按钮文字"
              value={textValue(selectedNode.resetText)}
              onChange={(event) => updateField('resetText', event.target.value)}
            />
          </Field>
          <Field label="可折叠">
            <Switch
              aria-label="可折叠"
              checked={Boolean(selectedNode.collapsible)}
              onChange={(checked) => updateField('collapsible', checked)}
            />
          </Field>
        </div>
      );
    }
    if (nodeType === 'table') {
      return (
        <div className="editor-fields">
          <Field label="表格标题">
            <Input
              aria-label="表格标题"
              value={textValue(selectedNode.title)}
              onChange={(event) => updateField('title', event.target.value)}
            />
          </Field>
          <Field label="表格运行时标识 tableKey">
            <Input
              aria-label="表格 tableKey"
              value={textValue(selectedNode.tableKey)}
              onChange={(event) => updateField('tableKey', event.target.value)}
            />
          </Field>
          <Field label="数据切片键 dataKey">
            <Input
              aria-label="表格 dataKey"
              value={textValue(selectedNode.dataKey)}
              onChange={(event) => updateField('dataKey', event.target.value)}
            />
          </Field>
          <Field label="默认分页大小">
            <InputNumber
              aria-label="默认分页大小"
              min={1}
              value={typeof selectedNode.defaultPageSize === 'number' ? selectedNode.defaultPageSize : 20}
              onChange={(value) => updateField('defaultPageSize', value ?? 20)}
            />
          </Field>
          <Field label="可选行">
            <Switch
              aria-label="可选行"
              checked={Boolean(selectedNode.selectable)}
              onChange={(checked) => updateField('selectable', checked)}
            />
          </Field>
          <Field label="显示分页">
            <Switch
              aria-label="显示分页"
              checked={selectedNode.pagination !== false}
              onChange={(checked) => updateField('pagination', checked)}
            />
          </Field>
          <Space wrap>
            <Button
              onClick={() => {
                const columns = Array.isArray(selectedNode.columns)
                  ? selectedNode.columns
                  : [];
                const nextColumn = {
                  dataIndex: `column${columns.length + 1}`,
                  title: `新列${columns.length + 1}`,
                  width: 100,
                };
                applyCandidate([...columns, nextColumn], [...selectedPath, 'columns'], setNodeError);
              }}
            >
              添加列
            </Button>
          </Space>
        </div>
      );
    }
    if (isColumnNode) {
      return (
        <div className="editor-fields">
          <Field label="列字段 dataIndex">
            <Input
              aria-label="列 dataIndex"
              value={textValue(selectedNode.dataIndex)}
              onChange={(event) => updateField('dataIndex', event.target.value)}
            />
          </Field>
          <Field label="列标题">
            <Input
              aria-label="列标题"
              value={textValue(selectedNode.title)}
              onChange={(event) => updateField('title', event.target.value)}
            />
          </Field>
          <Field label="列宽">
            <InputNumber
              aria-label="列宽"
              min={40}
              value={typeof selectedNode.width === 'number' ? selectedNode.width : undefined}
              onChange={(value) => updateField('width', value ?? undefined)}
            />
          </Field>
          <Field label="对齐">
            <Select
              aria-label="列对齐"
              allowClear
              value={typeof selectedNode.align === 'string' ? selectedNode.align : undefined}
              options={[
                { label: '左对齐', value: 'left' },
                { label: '居中', value: 'center' },
                { label: '右对齐', value: 'right' },
              ]}
              onChange={(value) => updateField('align', value)}
            />
          </Field>
        </div>
      );
    }
    if (nodeType === 'rowComponents') {
      return (
        <div className="editor-fields">
          <Space wrap>
            <Button onClick={() => addAction([...selectedPath, 'left'])}>
              添加左侧动作
            </Button>
            <Button onClick={() => addAction([...selectedPath, 'right'])}>
              添加右侧动作
            </Button>
          </Space>
        </div>
      );
    }
    if (nodeType && ['EffectButton', 'ModalForm', 'ModalButton', 'DownloadExcel', 'DropdownButton', 'UploadButton', 'BatchHandling'].includes(nodeType)) {
      return (
        <div className="editor-fields">
          <Field label="文本">
            <Input
              aria-label="动作文本"
              value={textValue(selectedNode.text)}
              onChange={(event) => updateField('text', event.target.value)}
            />
          </Field>
          {nodeType === 'ModalForm' || nodeType === 'ModalButton' ? (
            <Field label="标题">
              <Input
                aria-label="动作标题"
                value={textValue(selectedNode.title)}
                onChange={(event) => updateField('title', event.target.value)}
              />
            </Field>
          ) : null}
          {nodeType !== 'DropdownButton' ? (
            <Field label="按钮样式 buttonType">
              <Select
                aria-label="按钮样式"
                value={textValue(selectedNode.buttonType) || 'link'}
                options={BUTTON_TYPES}
                onChange={(value) => updateField('buttonType', value)}
              />
            </Field>
          ) : null}
          {nodeType === 'EffectButton' ? (
            <Field label="确认文案 confirmText">
              <Input
                aria-label="确认文案"
                value={textValue(selectedNode.confirmText)}
                onChange={(event) => updateField('confirmText', event.target.value || undefined)}
              />
            </Field>
          ) : null}
          {nodeType === 'ModalButton' ? (
            <Field label="容器 shellType">
              <Select
                aria-label="容器类型"
                value={textValue(selectedNode.shellType) || 'modal'}
                options={[
                  { label: '弹窗 modal', value: 'modal' },
                  { label: '抽屉 drawer', value: 'drawer' },
                ]}
                onChange={(value) => updateField('shellType', value)}
              />
            </Field>
          ) : null}
          {nodeType !== 'DropdownButton' ? (
            <Field label="成功后刷新页面">
              <Switch
                aria-label="成功后刷新"
                checked={Boolean(selectedNode.refreshOnSuccess)}
                onChange={(checked) => updateField('refreshOnSuccess', checked)}
              />
            </Field>
          ) : null}
          {parentIsActionList ? (
            <Space wrap>
              <Button onClick={addActionAfterSelected}>在后面添加动作</Button>
            </Space>
          ) : null}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="editor-shell">
      <div className="editor-top">
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            配置式编辑器
          </Typography.Title>
          <Typography.Text type="secondary">
            结构树、常见属性表单、节点 JSON 与 ReportPage 预览共用同一份可序列化配置。
          </Typography.Text>
        </div>
        <Space wrap>
          <Button
            type={viewMode === 'visual' ? 'primary' : 'default'}
            onClick={() => setViewMode('visual')}
          >
            可视化预览
          </Button>
          <Button
            type={viewMode === 'json' ? 'primary' : 'default'}
            onClick={() => setViewMode('json')}
          >
            整页 JSON
          </Button>
          <Button onClick={undo} disabled={past.length === 0}>
            撤销
          </Button>
          <Button onClick={redo} disabled={future.length === 0}>
            重做
          </Button>
          <Button onClick={download}>下载 JSON</Button>
          <label className="editor-upload">
            <input
              type="file"
              accept="application/json,.json"
              aria-label="导入 JSON 文件"
              onChange={(event) => void importFile(event.target.files?.[0])}
            />
            导入 JSON
          </label>
          <Button onClick={reset}>重置示例</Button>
        </Space>
      </div>

      <div className="editor-grid">
        <Card size="small" title="结构树" className="editor-panel">
          <div className="editor-tree">
            {tree.map((node) => (
              <TreeNode
                key={`${pathKey(node.path)}-${node.label}`}
                node={node}
                selected={selectedKey}
                onSelect={setSelectedPath}
              />
            ))}
          </div>
        </Card>

        <Card
          size="small"
          title={viewMode === 'visual' ? '实时预览' : '整页 JSON'}
          className="editor-panel editor-main-panel"
          data-testid="editor-main-panel"
        >
          {viewMode === 'visual' ? (
            <div className="editor-preview" data-testid="editor-preview">
              <ReportPage key={revision} page={config} />
            </div>
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              {wholeError ? (
                <Alert
                  type="error"
                  showIcon
                  title={wholeError}
                  data-testid="editor-json-error"
                />
              ) : null}
              <TextArea
                aria-label="整页 JSON"
                value={wholeJson}
                onChange={(event) => setWholeJson(event.target.value)}
                autoSize={{ minRows: 18, maxRows: 30 }}
                spellCheck={false}
              />
              <Space>
                <Button type="primary" onClick={applyWholeJson}>
                  应用 JSON
                </Button>
                <Button
                  onClick={() => {
                    setWholeJson(JSON.stringify(config, null, 2));
                    setWholeError(null);
                  }}
                >
                  还原文本
                </Button>
              </Space>
            </Space>
          )}
        </Card>

        <Card size="small" title="属性 / 节点 JSON" className="editor-panel">
          <div className="editor-inspector">
            <Space wrap style={{ marginBottom: 8 }}>
              <Tag>{selectedKey}</Tag>
              {nodeType ? <Tag color="blue">{nodeType}</Tag> : null}
            </Space>
            <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
              常见属性用结构化表单编辑，其余字段用节点 JSON 编辑；两者应用前都会校验整份配置。
            </Typography.Text>
            {renderStructuredFields()}
            {isArrayItem ? (
              <Space wrap style={{ marginBottom: 8 }}>
                <Button size="small" onClick={() => updateArrayItem(-1)}>
                  上移
                </Button>
                <Button size="small" onClick={() => updateArrayItem(1)}>
                  下移
                </Button>
                <Button size="small" danger onClick={deleteSelected}>
                  删除节点
                </Button>
              </Space>
            ) : null}
            {nodeError ? (
              <Alert
                type="error"
                showIcon
                title={nodeError}
                style={{ marginBottom: 8 }}
                data-testid="editor-node-error"
              />
            ) : null}
            <TextArea
              aria-label="节点 JSON"
              value={nodeJson}
              onChange={(event) => setNodeJson(event.target.value)}
              autoSize={{ minRows: 14, maxRows: 26 }}
              spellCheck={false}
            />
            <Button
              type="primary"
              style={{ marginTop: 8 }}
              onClick={applyNodeJson}
            >
              应用节点 JSON
            </Button>
          </div>
        </Card>
      </div>

      <div className="editor-status" data-testid="editor-validation">
        {errorCount === 0 ? (
          <Typography.Text type="success">校验通过：配置是可序列化子集</Typography.Text>
        ) : (
          <Typography.Text type="danger">
            校验未通过（{errorCount} 项）
            {validation.issues.slice(0, 3).map((issue) => (
              <span key={`${issue.path}-${issue.code}`}>
                {' '}
                · {issue.path} {issue.code}
              </span>
            ))}
          </Typography.Text>
        )}
      </div>
    </div>
  );
};
