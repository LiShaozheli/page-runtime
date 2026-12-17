import { Alert, Button, Card, Input, Space, Tag, Typography, message } from 'antd';
import type { FC } from 'react';
import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  ReportPage,
  getRequestTransport,
  setRequestTransport,
  validatePageConfig,
} from '../index';
import type { PageConfig } from '../index';
import { getAtPath, pathKey, setAtPath } from './paths';
import type { EditorPath } from './paths';
import { createSampleConfig, editorPreviewTransport } from './sampleConfig';
import { buildEditorTree } from './tree';
import type { EditorNode } from './tree';
import './editor.css';

const { TextArea } = Input;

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

export const EditorApp: FC = () => {
  const [config, setConfig] = useState<PageConfig>(() => createSampleConfig());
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

  useEffect(() => {
    setNodeJson(JSON.stringify(getAtPath(config, selectedPath), null, 2));
    setNodeError(null);
  }, [config, selectedPath]);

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

  const applyCandidate = (candidate: unknown, path: EditorPath, errorSetter: (value: string | null) => void) => {
    const nextConfig = (
      path.length === 0 ? candidate : setAtPath(config, path, candidate)
    ) as PageConfig;
    const nextValidation = validatePageConfig(nextConfig, { serializableOnly: true });
    if (!nextValidation.valid) {
      const first = nextValidation.issues.find((issue) => issue.severity === 'error');
      errorSetter(`${first?.path ?? '$'}: ${first?.code ?? 'INVALID'} ${first?.message ?? '配置不合法'}`);
      return;
    }
    errorSetter(null);
    setConfig(nextConfig);
    setRevision((value) => value + 1);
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
      setWholeError(`${first?.path ?? '$'}: ${first?.code ?? 'INVALID'} ${first?.message ?? '配置不合法'}`);
      return;
    }
    setWholeError(null);
    setConfig(parsed as PageConfig);
    setRevision((value) => value + 1);
  };

  const reset = () => {
    setConfig(createSampleConfig());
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
      setSelectedPath([]);
      setRevision((value) => value + 1);
      message.success('已导入配置');
    } catch (error) {
      message.error(`导入失败：${error instanceof Error ? error.message : '未知错误'}`);
    }
  };

  const selectedKey = pathKey(selectedPath);
  const errorCount = validation.issues.filter((issue) => issue.severity === 'error').length;

  return (
    <div className="editor-shell">
      <div className="editor-top">
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            配置式编辑器
          </Typography.Title>
          <Typography.Text type="secondary">
            结构树、属性 JSON 与 ReportPage 预览共用同一份可序列化配置。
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
                <Alert type="error" showIcon message={wholeError} data-testid="editor-json-error" />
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
            </Space>
            <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
              常用属性先通过结构化节点编辑；其余字段用节点 JSON 编辑，应用前会做可序列化校验。
            </Typography.Text>
            {nodeError ? (
              <Alert
                type="error"
                showIcon
                message={nodeError}
                style={{ marginBottom: 8 }}
                data-testid="editor-node-error"
              />
            ) : null}
            <TextArea
              aria-label="节点 JSON"
              value={nodeJson}
              onChange={(event) => setNodeJson(event.target.value)}
              autoSize={{ minRows: 16, maxRows: 28 }}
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
