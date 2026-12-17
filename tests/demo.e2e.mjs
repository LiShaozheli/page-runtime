import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';

const out = process.env.QA_OUT || '';
if (out) fs.mkdirSync(out, { recursive: true });
const shot = async (page, name) => {
  if (out) await page.screenshot({ path: path.join(out, name) });
};

let server;
let baseUrl = process.env.BASE_URL;
const port = Number(process.env.PORT || 5191);
if (!baseUrl) {
  const { createServer } = await import('vite');
  server = await createServer({
    root: process.cwd(),
    logLevel: 'error',
    server: { host: '127.0.0.1', port, strictPort: true },
  });
  await server.listen();
  baseUrl = `http://127.0.0.1:${port}/`;
}

const executableCandidates = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/microsoft-edge',
  '/usr/bin/google-chrome',
].filter(Boolean);
const executablePath = executableCandidates.find((candidate) => fs.existsSync(candidate));
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  headless: true,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const errs = [];
const isKnownThirdPartyWarning = (text) =>
  text.startsWith('Warning: [antd:') ||
  text.startsWith('Warning: [rc-collapse]') ||
  text.includes('findDOMNode is deprecated') ||
  text.includes('is deprecated in StrictMode') ||
  text.includes('`key` is not a prop');
page.on('console', (message) => {
  if (message.type() === 'error') {
    const text = message.text();
    if (!isKnownThirdPartyWarning(text)) {
      errs.push(text);
      console.log('CONSOLE_ERROR:', text.split('\n')[0].slice(0, 180));
    }
  }
});
page.on('pageerror', (error) => errs.push('PAGEERROR ' + error.message));

const failures = [];
const check = (condition, label) => {
  console.log(`${condition ? 'PASS' : 'FAIL'} ${label}`);
  if (!condition) failures.push(label);
};
const bodyText = () => page.locator('body').innerText();
const rows = () => page.locator('.ag-center-cols-container .ag-row').count();
const storeStatus = () => page.getByTestId('ledger-store-status').innerText();

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1900);
  check((await page.title()).includes('PageRuntime'), '页面标题为 PageRuntime');
  await shot(page, 'demo-complex-initial.png');

  // Initial data + shared page store + metadata panel
  check((await rows()) === 10, '初始台账 10 行');
  let status = await storeStatus();
  check(status.includes('共 26 条') && status.includes('已就绪') && status.includes('关键字：全部'), '页面 Store 初始状态展示 26 条/已就绪/全部');
  const meta = page.locator('.meta-panel').first();
  const metaText = await meta.innerText();
  check(metaText.includes('页面元数据') && /ƒ (request|fetchLedger)\(\)/.test(metaText), '元数据面板展示入口与函数标记');
  await page.getByRole('tab', { name: '台账列表' }).first().click();
  await page.getByRole('tab', { name: '行明细 Drawer' }).first().click();
  await page.waitForTimeout(250);
  const detailMetaText = await meta.innerText();
  check(detailMetaText.includes('基础信息') && detailMetaText.includes('"positions"') && detailMetaText.includes('"transactions"'), '元数据切换到行明细 Drawer 含嵌套表格配置');
  await page.getByRole('tab', { name: '嵌套演示 Drawer' }).first().click();
  await page.waitForTimeout(250);
  const nestedMetaText = await meta.innerText();
  check(nestedMetaText.includes('nested-home') && nestedMetaText.includes('"gridLayout"') && nestedMetaText.includes('打开第三层页面'), '元数据切换到嵌套演示 Drawer');
  await page.getByRole('tab', { name: '入口 PageModel' }).first().click();
  await page.waitForTimeout(200);

  // Search / reset through the shared store
  const keyword = page.getByPlaceholder('产品 / 类别 / 编号 / 经理').first();
  await keyword.fill('远山');
  await page.getByRole('button', { name: /查询/ }).first().click();
  await page.waitForTimeout(1000);
  check((await rows()) === 5, '按关键字查询剩 5 行');
  status = await storeStatus();
  check(status.includes('共 5 条') && status.includes('关键字：远山') && status.includes('已就绪'), '查询后页面 Store 同步 keyword/总数为 5');
  await page.getByRole('button', { name: /重\s*置/ }).first().click();
  await page.waitForTimeout(1000);
  check((await rows()) === 10, '重置后回到 10 行');
  status = await storeStatus();
  check(status.includes('共 26 条') && status.includes('关键字：全部'), '重置后页面 Store 恢复 26 条/全部');

  // Nested Drawer -> GridLayout -> NewCollapse -> Modal
  await page.getByRole('button', { name: '嵌套页面演示' }).first().click();
  await page.waitForTimeout(1200);
  let body = await bodyText();
  check(
    body.includes('嵌套页面演示：Drawer → GridLayout → NewCollapse → Modal') &&
      body.includes('容器嵌套') &&
      body.includes('左列 · 独立请求') &&
      body.includes('折叠面板里的内容'),
    '嵌套 Drawer 渲染 GridLayout/NewCollapse',
  );
  await shot(page, 'demo-complex-nested-drawer.png');
  await page.getByRole('button', { name: '打开第三层页面' }).first().click();
  await page.waitForTimeout(900);
  body = await bodyText();
  check(body.includes('第三层 · 策略说明') && body.includes('Drawer → GridLayout → NewCollapse → Modal'), '第三层 Modal 正常打开');
  await shot(page, 'demo-complex-level3-modal.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(650);

  // Row detail Drawer with nested Tabs and nested tables
  await page.getByRole('button', { name: '查看明细' }).first().click();
  await page.waitForTimeout(1300);
  body = await bodyText();
  check(
    body.includes('台账明细') &&
      body.includes('基础信息') &&
      body.includes('持仓与流水') &&
      body.includes('风险画像') &&
      body.includes('运作与风控说明'),
    '行明细 Drawer 基础信息/嵌套折叠正常',
  );
  await shot(page, 'demo-complex-detail-basic.png');
  await page.getByRole('tab', { name: '持仓与流水' }).first().click();
  await page.waitForTimeout(1400);
  body = await bodyText();
  check(
    body.includes('前几大持仓（嵌套表格）') &&
      body.includes('交易流水（嵌套表格）') &&
      body.includes('资产类别') &&
      body.includes('经办') &&
      body.includes('申购') &&
      body.includes('分红'),
    '持仓与流水两个嵌套表格正常渲染',
  );
  await shot(page, 'demo-complex-detail-holdings.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  // Overview tab
  await page.getByRole('tab', { name: '组合概览' }).first().click();
  await page.waitForTimeout(1200);
  body = await bodyText();
  check(
    body.includes('台账总数') &&
      body.includes('名义金额合计') &&
      body.includes('策略类别') &&
      body.includes('统计口径') &&
      body.includes('稳健策略'),
    '组合概览页正常渲染',
  );
  await shot(page, 'demo-complex-overview.png');

  // Create modal: validation + success writes to in-memory store and refreshes list
  await page.getByRole('tab', { name: '台账列表' }).first().click();
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: '新建台账' }).first().click();
  await page.waitForTimeout(700);
  const modal = page.locator('.ant-modal-content').filter({ hasText: '新建台账' }).first();
  check((await modal.count()) === 1, '新建台账弹窗打开');
  const ok = modal.getByRole('button', { name: /确\s*定|OK/ }).first();
  await ok.click();
  await page.waitForTimeout(500);
  check((await modal.innerText()).includes('请选择产品'), '新建台账必填校验提示');
  await shot(page, 'demo-complex-create-modal.png');
  const selects = modal.locator('.ant-select');
  await selects.nth(0).click();
  await page.waitForTimeout(300);
  await page.locator('.ant-select-item-option').filter({ hasText: '星河稳健 1 号' }).first().click();
  await page.waitForTimeout(250);
  await selects.nth(1).click();
  await page.waitForTimeout(300);
  await page.locator('.ant-select-item-option').filter({ hasText: '稳健策略' }).first().click();
  await page.waitForTimeout(250);
  await modal.locator('#notional').fill('1234567');
  await ok.click();
  await page.waitForTimeout(1500);
  body = await bodyText();
  check(body.includes('L027') && body.includes('已创建 L027'), '提交后创建 L027 并提示成功');
  status = await storeStatus();
  check(status.includes('共 27 条'), '创建后页面 Store 同步为 27 条');
  await shot(page, 'demo-complex-created.png');

  check(errs.length === 0, `无 console/page error${errs.length ? ': ' + JSON.stringify(errs.slice(0, 5)) : ''}`);
} finally {
  await browser.close();
  if (server) await server.close();
}

if (failures.length) {
  console.error(`\n${failures.length} 项检查失败：`);
  failures.forEach((label) => console.error(' - ' + label));
  process.exitCode = 1;
} else {
  console.log('\nAll PageRuntime demo e2e checks passed.');
}
