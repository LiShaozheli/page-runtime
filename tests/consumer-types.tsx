import { defineAction, defineRequest } from '../src/index';
import type { EffectButtonConfig } from '../src/index';

type Row = { id: string; code: string };
type RowCheckResult = { checked: number };

export const typedRowCheck = defineAction<EffectButtonConfig<RowCheckResult>>({
  type: 'EffectButton',
  text: '类型化核对',
  request: defineRequest<Row[], RowCheckResult>(async (ctx) => {
    const rows = ctx.arg ?? [];
    return { ok: true, data: { checked: rows.length } };
  }),
  onSuccess: (result) => {
    const checked: number = result.data.checked;
    void checked;
  },
});
