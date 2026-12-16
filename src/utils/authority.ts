export const isQiankunSlave = (): boolean =>
  typeof window !== 'undefined' && Boolean((window as any).__POWERED_BY_QIANKUN__);
