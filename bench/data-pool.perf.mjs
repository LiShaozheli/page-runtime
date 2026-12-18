#!/usr/bin/env node
/**
 * PageDataPool 数据层性能基准（Node，无浏览器渲染）。
 *
 * 运行：npm run bench（会先 build:lib 再执行本文件）
 * 目的：观察 Immer update、结构共享、大数组单行修改、整表替换、订阅者 fan-out 的相对成本。
 * 说明：时间受机器负载影响，只打印测量值，不设容易抖动的硬阈值；正确性用断言检查。
 */
import os from 'node:os';
import { performance } from 'node:perf_hooks';
import { createPageDataPool, createPageRuntime } from '../lib/index.js';

function makeRows(count, tag = 'v1') {
  return Array.from({ length: count }, (_, index) => ({
    id: `R${index + 1}`,
    customer: `客户 ${index + 1} ${tag}`,
    amount: (index + 1) * 10,
    status: index % 2 === 0 ? '正常' : '关注',
    remark: '',
    owner: `经理 ${(index % 37) + 1}`,
  }));
}

function stats(times) {
  const sorted = [...times].sort((a, b) => a - b);
  const total = sorted.reduce((sum, value) => sum + value, 0);
  const pick = (p) =>
    sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
  return {
    iterations: sorted.length,
    totalMs: total,
    avgMs: total / sorted.length,
    p50Ms: pick(0.5),
    p95Ms: pick(0.95),
    maxMs: sorted[sorted.length - 1],
    updatesPerSec: 1000 / (total / sorted.length),
  };
}

function bench(fn, iterations, warmup = 20) {
  for (let i = 0; i < warmup; i += 1) fn(i, true);
  const times = [];
  for (let i = 0; i < iterations; i += 1) {
    const start = performance.now();
    fn(i, false);
    times.push(performance.now() - start);
  }
  return stats(times);
}

function fmt(result) {
  return {
    iterations: result.iterations,
    avgMs: Number(result.avgMs.toFixed(4)),
    p50Ms: Number(result.p50Ms.toFixed(4)),
    p95Ms: Number(result.p95Ms.toFixed(4)),
    maxMs: Number(result.maxMs.toFixed(4)),
    updatesPerSec: Math.round(result.updatesPerSec),
  };
}

function assert(condition, message) {
  if (!condition) {
    console.error(`ASSERTION FAILED: ${message}`);
    process.exitCode = 1;
  }
}

console.log('=== PageDataPool 数据层基准（Node）===');
console.log(
  `环境: Node ${process.version} · ${os.platform()} ${os.arch()} · ${os.cpus()[0]?.model ?? 'unknown CPU'} · ${Math.round(os.totalmem() / 1024 / 1024 / 1024)}GB RAM`,
);
console.log('');

const results = {};

// A. 小型页面树：轻量共享值更新（基线）
{
  const pool = createPageDataPool();
  const root = createPageRuntime(
    { pagination: { page: 0, pageSize: 20 } },
    { dataPool: pool, path: 'root', kind: 'root', values: { customer: '初始', counter: 0 } },
  );
  for (let i = 0; i < 4; i += 1) {
    createPageRuntime(undefined, {
      dataPool: pool,
      path: `root/content[${i}]`,
      parentPath: 'root',
      kind: 'nested',
    });
  }
  let notified = 0;
  const unsubscribe = pool.subscribe(() => {
    notified += 1;
  });
  results.smallValuesUpdate = bench((i) => {
    pool.update((draft) => {
      draft.nodes.root.values.customer = `客户-${i}`;
    });
  }, 2000, 50);
  unsubscribe();
  assert(root.store.getState().pagination.page === 0, 'small runtime state stays intact');
  assert(notified > 0, 'subscriber notified');
}

// B. 10000 行大表所在页面树：更新无关共享值（应不受大数组影响，节点 state 引用保持）
{
  const pool = createPageDataPool();
  const rows = makeRows(10000);
  const root = createPageRuntime(
    { dataSource: rows, pagination: { page: 0, pageSize: 20 } },
    { dataPool: pool, path: 'root', kind: 'root', values: { customer: '初始', counter: 0 } },
  );
  for (let i = 0; i < 9; i += 1) {
    createPageRuntime(undefined, {
      dataPool: pool,
      path: `root/content[${i}]`,
      parentPath: 'root',
      kind: 'nested',
    });
  }
  const initialRowsRef = pool.getState().nodes.root.state.dataSource;
  const initialStateRef = pool.getState().nodes.root.state;
  let notified = 0;
  const unsubscribe = pool.subscribe(() => {
    notified += 1;
  });
  results.largeUnrelatedUpdate = bench((i) => {
    pool.update((draft) => {
      draft.nodes.root.values.customer = `客户-${i}`;
    });
  }, 500, 20);
  unsubscribe();
  assert(notified >= 500, 'each update (including warmup) notifies subscribers');
  assert(
    pool.getState().nodes.root.state === initialStateRef,
    'unrelated values update keeps node.state reference (runtime subscribers not notified)',
  );
  assert(
    pool.getState().nodes.root.state.dataSource === initialRowsRef,
    'large dataSource array keeps reference on unrelated update',
  );
  assert(
    root.store.getState().dataSource === initialRowsRef,
    'runtime.store.getState().dataSource still same reference',
  );
}

// C. 10000 行大表：原地修改单行字段（Immer 只重写路径上对象，数组结构共享）
{
  const pool = createPageDataPool();
  const rows = makeRows(10000);
  createPageRuntime(
    { dataSource: rows, pagination: { page: 0, pageSize: 20 } },
    { dataPool: pool, path: 'root', kind: 'root', values: {} },
  );
  const beforeRows = pool.getState().nodes.root.state.dataSource;
  results.largeRowUpdate = bench((i) => {
    pool.update((draft) => {
      draft.nodes.root.state.dataSource[5000].remark = `修改-${i}`;
    });
  }, 300, 10);
  const afterRows = pool.getState().nodes.root.state.dataSource;
  assert(afterRows[5000].remark === '修改-299', 'row field updated in draft');
  assert(beforeRows[5000].remark === '', 'initial immutable snapshot remains intact');
  assert(afterRows !== beforeRows, 'array reference changes when a row changes');
}

// D. 10000 行大表：一次性替换整个 dataSource（预先构造新数组，测池更新的成本）
{
  const pool = createPageDataPool();
  createPageRuntime(
    { dataSource: makeRows(10000), pagination: { page: 0, pageSize: 20 } },
    { dataPool: pool, path: 'root', kind: 'root', values: {} },
  );
  const replacements = Array.from({ length: 20 }, (_, i) => makeRows(10000, `new-${i}`));
  results.largeReplaceDataSource = bench(
    (i) => {
      pool.update((draft) => {
        draft.nodes.root.state.dataSource = replacements[i];
      });
    },
    20,
    3,
  );
  assert(pool.getState().nodes.root.state.dataSource.length === 10000, 'replacement keeps 10000 rows');
}

// E. 订阅者 fan-out：100 个 pool.subscribe 监听器下更新共享值
{
  const pool = createPageDataPool();
  createPageRuntime(
    { dataSource: makeRows(10000), pagination: { page: 0, pageSize: 20 } },
    { dataPool: pool, path: 'root', kind: 'root', values: { counter: 0 } },
  );
  let seen = 0;
  const unsubscribes = [];
  for (let s = 0; s < 100; s += 1) {
    unsubscribes.push(
      pool.subscribe((state) => {
        if (typeof state.nodes.root?.values.counter === 'number') seen += 1;
      }),
    );
  }
  results.fanOut100Subscribers = bench((i) => {
    pool.update((draft) => {
      draft.nodes.root.values.counter = i + 1;
    });
  }, 300, 20);
  unsubscribes.forEach((fn) => fn());
  assert(seen === 320 * 100, '100 subscribers each called once per update');
}

console.log(JSON.stringify(results, null, 2));

const summary = Object.entries(results)
  .map(([name, result]) => ({
    scenario: name,
    ...fmt(result),
  }))
  .sort((a, b) => a.avgMs - b.avgMs);
console.log('\n=== 汇总（平均耗时从快到慢）===');
console.table(summary);
console.log(
  '\n注意：以上为数据层（Immer produce + Zustand 通知）耗时，不包含 React / AG Grid / 浏览器绘制；浏览器端见 npm run perf:browser。',
);
