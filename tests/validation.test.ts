import { describe, expect, it } from 'vitest';
import {
  assertValidPageConfig,
  isSerializablePageConfig,
  PageConfigValidationError,
  validatePageConfig,
} from '../src/runtime/validation';
import type { PageConfig } from '../src/runtime/pageConfig';

const sample: PageConfig = {
  name: 'ledger',
  title: '台账列表',
  request: {
    url: '/api/ledger',
    method: 'GET',
    query: { page: 0 },
  },
  content: [
    {
      type: 'form',
      columns: [{ name: 'keyword', label: '关键字', valueType: 'text' }],
    },
    {
      type: 'rowComponents',
      left: [
        {
          type: 'EffectButton',
          text: '核对',
          request: { url: '/api/check', method: 'POST', body: { checked: true } },
          refreshOnSuccess: true,
        },
      ],
      right: [
        {
          type: 'ModalForm',
          text: '新建',
          columns: [{ name: 'name', label: '名称', required: true }],
          request: { url: '/api/ledger', method: 'POST' },
        },
      ],
    },
    {
      type: 'table',
      tableKey: 'main',
      dataKey: 'rows',
      selectable: true,
      columns: [
        { dataIndex: 'name', title: '名称' },
        {
          dataIndex: '__actions',
          title: '操作',
          actions: [
            {
              type: 'ModalButton',
              text: '详情',
              page: { name: 'detail', content: [{ type: 'divider' }] },
            },
          ],
        },
      ],
    },
  ],
};

describe('validatePageConfig', () => {
  it('accepts a complete serializable page config', () => {
    expect(validatePageConfig(sample, { serializableOnly: true })).toEqual({
      valid: true,
      issues: [],
    });
    expect(isSerializablePageConfig(sample)).toBe(true);
    expect(() => assertValidPageConfig(sample, { serializableOnly: true })).not.toThrow();
  });

  it('accepts runtime-only function requests and node renderers when not serializable-only', () => {
    const runtimeConfig: PageConfig = {
      request: async () => ({ ok: true, data: [] }),
      content: [{ type: 'node', render: () => 'custom' }],
    };
    expect(validatePageConfig(runtimeConfig).valid).toBe(true);
    const result = validatePageConfig(runtimeConfig, { serializableOnly: true });
    expect(result.valid).toBe(false);
    expect(result.issues.some((issue) => issue.code === 'NON_SERIALIZABLE')).toBe(true);
  });

  it('reports structural errors with paths and codes', () => {
    const invalid = {
      content: [
        { type: 'table', columns: [] },
        { type: 'rowComponents', left: [{ type: 'EffectButton', text: 'bad' }] },
        { type: 'gridLayout', columns: [{ span: 12 } as never] },
        { type: 'newCollapse', panels: [{ title: 'x' } as never] },
      ],
    } as unknown as PageConfig;
    const result = validatePageConfig(invalid);
    expect(result.valid).toBe(false);
    const codes = result.issues.map((issue) => issue.code);
    expect(codes).toContain('MISSING_TABLE_COLUMNS');
    expect(codes).toContain('MISSING_ACTION_REQUEST');
    expect(codes).toContain('INVALID_GRID_COLUMN');
    expect(codes).toContain('INVALID_COLLAPSE_PANEL');
  });

  it('rejects cycles, non-plain objects and NaN in serializable mode', () => {
    const cyclic: Record<string, unknown> = { content: [] };
    cyclic.self = cyclic;
    expect(validatePageConfig(cyclic, { serializableOnly: true }).issues.some((i) => i.code === 'CYCLE')).toBe(true);
    const withDate = { content: [], date: new Date() };
    expect(validatePageConfig(withDate, { serializableOnly: true }).valid).toBe(false);
    const withNaN = { content: [], n: Number.NaN };
    expect(validatePageConfig(withNaN, { serializableOnly: true }).valid).toBe(false);
  });

  it('throws PageConfigValidationError from assertValidPageConfig', () => {
    expect(() => assertValidPageConfig({ content: 'nope' })).toThrow(PageConfigValidationError);
  });
});
