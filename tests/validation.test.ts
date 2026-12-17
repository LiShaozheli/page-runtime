import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PageConfigValidationError,
  assertValidPageConfig,
  isSerializablePageConfig,
  validatePageConfig,
} from '../src/components/PageComponent/validation';

const makeValidConfig = () => ({
  title: ['PageRuntime', '测试页面'],
  page: [
    {
      title: '台账列表',
      name: 'ledger-list',
      request: { url: '/api/ledger', method: 'GET' },
      content: [
        {
          type: 'form',
          columns: [{ title: '关键字', dataIndex: 'keyword', valueType: 'text' }],
        },
        {
          type: 'rowComponents',
          left: [
            {
              type: 'EffectButton',
              text: '核对',
              request: { url: '/api/ledger/check', method: 'POST' },
            },
            {
              type: 'ModalButton',
              text: '查看详情',
              shellType: 'drawer',
              page: {
                content: [
                  {
                    type: 'gridLayout',
                    columnCount: 2,
                    colGroup: [
                      {
                        col: 12,
                        page: {
                          content: [
                            {
                              type: 'newCollapse',
                              data: [
                                {
                                  title: '持仓',
                                  defaultActive: true,
                                  page: {
                                    content: [
                                      {
                                        type: 'table',
                                        dataIndex: 'positions',
                                        columns: [{ title: '资产', dataIndex: 'name' }],
                                      },
                                    ],
                                  },
                                },
                              ],
                            },
                          ],
                        },
                      },
                    ],
                  },
                ],
              },
            },
          ],
        },
        {
          type: 'table',
          dataIndex: 'records',
          columns: [{ title: '编号', dataIndex: 'id' }],
        },
        { type: 'divider' },
      ],
    },
    {
      title: '概览',
      name: 'overview',
      content: [{ type: 'descriptions', column: 4 }],
    },
  ],
});

describe('validatePageConfig', () => {
  it('accepts a complete serializable page config', () => {
    const config = makeValidConfig();
    const normal = validatePageConfig(config);
    const serializable = validatePageConfig(config, { serializableOnly: true });
    expect(normal.valid).toBe(true);
    expect(normal.errors).toEqual([]);
    expect(serializable.valid).toBe(true);
    expect(serializable.errors).toEqual([]);
    expect(isSerializablePageConfig(config)).toBe(true);
  });

  it('reports root and page structure errors with paths', () => {
    expect(validatePageConfig(null).errors[0]).toMatchObject({
      path: '$',
      code: 'INVALID_PAGE_MODEL',
    });
    expect(validatePageConfig({}).errors[0]).toMatchObject({
      path: '$.page',
      code: 'MISSING_PAGE',
    });
    expect(validatePageConfig({ page: [] }).errors[0]).toMatchObject({
      path: '$.page',
      code: 'EMPTY_PAGE_ARRAY',
    });
    const missingContent = validatePageConfig({ page: { name: 'empty' } });
    expect(missingContent.errors).toContainEqual(
      expect.objectContaining({ path: '$.page.content', code: 'MISSING_CONTENT' }),
    );
  });

  it('reports unknown content types and missing columns', () => {
    const result = validatePageConfig({
      page: {
        content: [
          { type: 'magic' },
          { type: 'form' },
          { type: 'table', columns: [] },
        ],
      },
    });
    expect(result.valid).toBe(false);
    expect(result.errors.map((issue) => issue.code)).toEqual(
      expect.arrayContaining([
        'UNKNOWN_CONTENT_TYPE',
        'MISSING_COLUMNS',
        'EMPTY_COLUMNS',
      ]),
    );
  });

  it('validates nested gridLayout, collapse and ModalButton pages', () => {
    const result = validatePageConfig({
      page: {
        content: [
          { type: 'gridLayout', colGroup: [{ col: 12 }] },
          { type: 'newCollapse', data: [{ title: '面板' }] },
          {
            type: 'rowComponents',
            left: [
              { type: 'ModalButton', text: '缺 page', shellType: 'modal' },
              { type: 'ModalForm', text: '缺 columns' },
              { type: 'EffectButton', text: '缺 url', request: { method: 'POST' } },
            ],
          },
        ],
      },
    });
    expect(result.valid).toBe(false);
    expect(result.errors.map((issue) => issue.code)).toEqual(
      expect.arrayContaining([
        'MISSING_COL_PAGE',
        'MISSING_COLLAPSE_PAGE',
        'MISSING_ACTION_PAGE',
        'MISSING_COLUMNS',
        'MISSING_REQUEST_URL',
      ]),
    );
  });

  it('allows function requests and node in normal mode but rejects them in serializableOnly mode', () => {
    const config = {
      page: {
        request: async () => ({ error: false, data: [] }),
        content: [
          { type: 'node', node: () => null },
          {
            type: 'rowComponents',
            left: [
              {
                type: 'EffectButton',
                text: 'runtime',
                request: async () => ({ error: false }),
              },
            ],
          },
        ],
      },
    };
    const normal = validatePageConfig(config);
    expect(normal.valid).toBe(true);
    expect(normal.warnings.map((issue) => issue.code)).toContain('RUNTIME_NODE');

    const serializable = validatePageConfig(config, { serializableOnly: true });
    expect(serializable.valid).toBe(false);
    expect(serializable.errors.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['REQUEST_NOT_SERIALIZABLE', 'RUNTIME_NODE']),
    );
    expect(isSerializablePageConfig(config)).toBe(false);
  });

  it('rejects runtime hooks, runtime-only fields, React nodes and cycles in serializable mode', () => {
    const node = { $$typeof: Symbol.for('react.element'), type: 'div', props: {} };
    const config: any = {
      page: {
        content: [
          { type: 'node', node },
          {
            type: 'rowComponents',
            left: [
              {
                type: 'EffectButton',
                request: { url: '/api/x', requestPreProcess: (params: any) => params },
              },
            ],
          },
        ],
      },
    };
    config.parentProps = [{ gridApi: {} }];
    const result = validatePageConfig(config, { serializableOnly: true });
    expect(result.valid).toBe(false);
    expect(result.errors.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['NON_SERIALIZABLE', 'RUNTIME_ONLY_FIELD', 'REQUEST_HOOK_NOT_SERIALIZABLE']),
    );

    const cyclic: any = { page: { content: [] } };
    cyclic.self = cyclic;
    const cycleResult = validatePageConfig(cyclic, { serializableOnly: true });
    expect(cycleResult.errors.map((issue) => issue.code)).toContain('CYCLE');
  });

  it('assertValidPageConfig throws structured issues for invalid configs', () => {
    expect(() => assertValidPageConfig({ page: { content: [{ type: 'bad' }] } })).toThrow(PageConfigValidationError);
    try {
      assertValidPageConfig({ page: { content: [{ type: 'bad' }] } });
    } catch (error) {
      expect(error).toBeInstanceOf(PageConfigValidationError);
      expect((error as PageConfigValidationError).issues[0].code).toBe('UNKNOWN_CONTENT_TYPE');
    }
    expect(() => assertValidPageConfig(makeValidConfig(), { serializableOnly: true })).not.toThrow();
  });

  it('ships a matching JSON Schema document for editors and AI-generated configs', () => {
    const schemaPath = path.resolve(__dirname, '../schema/page-runtime.schema.json');
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    expect(schema.$schema).toContain('json-schema.org/draft/2020-12/schema');
    expect(schema.required).toContain('page');
    expect(schema.$defs.page.required).toContain('content');
    expect(schema.$defs.request.required).toContain('url');
    expect(schema.$defs.content.oneOf.length).toBeGreaterThanOrEqual(6);
  });
});
