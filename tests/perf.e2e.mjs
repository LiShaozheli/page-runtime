import { performance } from 'node:perf_hooks';
import { launchContext } from './e2e-helper.mjs';

/**
 * 大数据联动浏览器端基准（Playwright + Chromium + Vite dev）。
 * 运行：npm run perf:browser；可选 PERF_ROWS=1000,5000,10000 控制行数。
 * 输出 update→layout effect 耗时；不设硬阈值（CI 抖动大），只打印测量结果并做功能正确性检查。
 */
const { page, baseUrl, check, finish } = await launchContext({ port: 5195 });
const rowCounts = (process.env.PERF_ROWS || '1000,5000')
  .split(',')
  .map((value) => Number(value.trim()))
  .filter((value) => Number.isFinite(value) && value >= 100);

function summary(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const total = sorted.reduce((sum, value) => sum + value, 0);
  const pick = (p) =>
    sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))];
  return {
    samples: sorted.length,
    avgMs: Number((total / sorted.length).toFixed(2)),
    p50Ms: Number(pick(0.5).toFixed(2)),
    p95Ms: Number(pick(0.95).toFixed(2)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(2)),
  };
}

async function clickAndMeasure(buttonName, mode) {
  const button = page.getByRole('button', { name: buttonName });
  const counterLocator = page.getByTestId('perf-counter');
  const beforeText = await counterLocator.innerText();
  const before = Number(/counter=(\d+)/.exec(beforeText)?.[1] ?? 0);
  await button.click();
  await page.waitForFunction(
    ({ expected, expectedMode }) =>
      window.__perfResult &&
      window.__perfResult.counter > expected &&
      window.__perfResult.mode === expectedMode,
    { expected: before, expectedMode: mode },
    { timeout: 30000 },
  );
  return page.evaluate(() => window.__perfResult.elapsedMs);
}

async function measure(buttonName, mode, samples = 20) {
  const button = page.getByRole('button', { name: buttonName });
  for (let i = 0; i < 5; i += 1) {
    await clickAndMeasure(buttonName, mode);
  }
  const values = [];
  for (let i = 0; i < samples; i += 1) {
    const buttonVisible = await button.isVisible();
    if (!buttonVisible) throw new Error(`button hidden: ${buttonName}`);
    values.push(await clickAndMeasure(buttonName, mode));
  }
  return summary(values);
}

const results = [];
try {
  for (const rows of rowCounts) {
    const loadStart = performance.now();
    await page.goto(`${baseUrl}tests/perf.html?rows=${rows}`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.waitForSelector('.ag-row', { timeout: 60000 });
    await page.waitForFunction(
      (expected) =>
        document
          .querySelector('[data-testid="perf-probe"]')
          ?.textContent?.includes(`行数=${expected}`),
      rows,
      { timeout: 30000 },
    );
    const loadMs = Number((performance.now() - loadStart).toFixed(0));

    const shared = await measure('更新共享值', 'shared-values');
    const row = await measure('更新一行大数据', 'row-update');
    const batch = await measure('更新100行大数据', 'batch-100');

    const probeText = await page.getByTestId('perf-probe').innerText();
    const counterText = await page.getByTestId('perf-counter').innerText();
    check(probeText.includes(`行数=${rows}`), `${rows} 行大表已完整挂载并进入数据池`);
    check(
      probeText.includes('修改-'),
      `${rows} 行下更新单行/批量数据后页面端读到最新备注`,
    );
    check(
      /counter=\d+/.test(counterText),
      `${rows} 行下共享值联动触发 React 更新并完成 layout 提交`,
    );

    results.push({
      rows,
      loadMs,
      共享值联动_ms: shared,
      更新一行_ms: row,
      更新100行_ms: batch,
    });
  }

  console.log('\n=== 浏览器端大数据联动基准（按钮处理开始 → React layout effect）===');
  console.table(
    results.map((item) => ({
      rows: item.rows,
      loadMs: item.loadMs,
      sharedAvgMs: item.共享值联动_ms.avgMs,
      sharedP95Ms: item.共享值联动_ms.p95Ms,
      rowAvgMs: item.更新一行_ms.avgMs,
      rowP95Ms: item.更新一行_ms.p95Ms,
      batch100AvgMs: item.更新100行_ms.avgMs,
      batch100P95Ms: item.更新100行_ms.p95Ms,
    })),
  );
  console.log(JSON.stringify(results, null, 2));
} finally {
  await finish('performance');
}
