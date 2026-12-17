import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTION_TYPES, PAGE_CONTENT_TYPES } from '../src/runtime/validation';
import { createSampleConfig } from '../src/editor/sampleConfig';
import { validatePageConfig } from '../src/runtime/validation';

const schemaPath = path.resolve(process.cwd(), 'schema/page-runtime.schema.json');

describe('page-runtime JSON Schema', () => {
  it('is valid JSON with draft 2020-12 and shares the runtime vocabularies', () => {
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8')) as {
      $schema: string;
      $defs: Record<string, any>;
    };
    expect(schema.$schema).toContain('draft/2020-12/schema');
    const schemaText = JSON.stringify(schema);
    for (const type of ACTION_TYPES) expect(schemaText).toContain(`"${type}"`);
    for (const type of PAGE_CONTENT_TYPES) {
      if (type === 'node' || type === 'descriptions') continue;
      expect(schemaText).toContain(`"${type}"`);
    }
  });

  it('editor sample is serializable and represents every serializable content type in schema', () => {
    const sample = createSampleConfig();
    expect(validatePageConfig(sample, { serializableOnly: true })).toEqual({
      valid: true,
      issues: [],
    });
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8')) as {
      $defs: { content: { oneOf: { properties?: { type?: { const?: string } } }[] } };
    };
    const contentTypes = schema.$defs.content.oneOf
      .map((entry) => entry.properties?.type?.const)
      .filter(Boolean);
    expect(contentTypes).toContain('form');
    expect(contentTypes).toContain('table');
    expect(contentTypes).toContain('rowComponents');
    expect(contentTypes).toContain('divider');
  });
});
