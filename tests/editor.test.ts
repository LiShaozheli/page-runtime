import { describe, expect, it } from 'vitest';
import { validatePageConfig } from '../src/components/PageComponent/validation';
import {
  getAtPath,
  moveInArray,
  removeAtPath,
  setAtPath,
} from '../src/editor/paths';
import {
  createSampleEditorConfig,
  editorPreviewTransport,
} from '../src/editor/sampleConfig';
import {
  buildEditorTree,
  firstPagePath,
  flattenTree,
} from '../src/editor/tree';

describe('editor protocol helpers', () => {
  it('starts from a valid serializable sample with nested pages and actions in the tree', () => {
    const config = createSampleEditorConfig();
    const result = validatePageConfig(config, { serializableOnly: true });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    const tree = buildEditorTree(config);
    const flat = flattenTree(tree);
    expect(firstPagePath(config)).toEqual(['page']);
    expect(flat.filter((node) => node.kind === 'page').map((node) => node.label)).toEqual(
      expect.arrayContaining(['台账示例', '示例说明']),
    );
    expect(flat.some((node) => node.kind === 'content' && node.label.includes('表格'))).toBe(true);
    expect(flat.some((node) => node.kind === 'action' && node.label.includes('查看说明'))).toBe(true);
  });

  it('reads, updates, removes and moves nodes immutably by editor path', () => {
    const config = createSampleEditorConfig();
    const tablePath = ['page', 'content', 2];
    expect(getAtPath(config, tablePath).title).toBe('台账列表');
    const updated = setAtPath(config, [...tablePath, 'title'], () => '新标题');
    expect(getAtPath(updated, tablePath).title).toBe('新标题');
    expect(getAtPath(config, tablePath).title).toBe('台账列表');

    const removed = removeAtPath(updated, ['page', 'content', 2]);
    expect(getAtPath(removed, ['page', 'content']).length).toBe(2);
    expect(getAtPath(updated, ['page', 'content']).length).toBe(3);

    const moved = moveInArray(updated, ['page', 'content'], 2, -1);
    expect(getAtPath(moved, ['page', 'content', 1]).title).toBe('新标题');
    expect(moveInArray(updated, ['page', 'content'], 0, -1)).toBe(updated);
  });
});

describe('editor preview transport', () => {
  it('filters and paginates GET /api/ledger preview data', async () => {
    const filtered = await editorPreviewTransport('/api/ledger', {
      method: 'GET',
      params: { keyword: '远山', page: 0, pageSize: 10 },
    });
    expect(filtered.error).toBe(false);
    expect(filtered.data.totalCount).toBe(2);
    expect(filtered.data.page.map((row: any) => row.id)).toEqual(['L003', 'L004']);

    const paged = await editorPreviewTransport('/api/ledger', {
      method: 'GET',
      params: { page: 1, pageSize: 2 },
    });
    expect(paged.data.totalCount).toBe(6);
    expect(paged.data.page.map((row: any) => row.id)).toEqual(['L003', 'L004']);
  });

  it('acknowledges serializable action requests in preview mode', async () => {
    const result = await editorPreviewTransport('/api/ledger/check', {
      method: 'POST',
      data: { ids: ['L001'] },
    });
    expect(result.error).toBe(false);
    expect(result.data.ok).toBe(true);
  });
});
