import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const out = process.env.QA_OUT || '';
if (out) fs.mkdirSync(out, { recursive: true });
const shot = async (page, name) => {
  if (out) await page.screenshot({ path: path.join(out, name), fullPage: false });
};

let server;
let baseUrl = process.env.EDITOR_BASE_URL;
const port = Number(process.env.EDITOR_PORT || 5192);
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
const page = await browser.newPage({ viewport: { width: 1500, height: 1050 }, deviceScaleFactor: 1 });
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
const treeNodes = () => page.locator('[data-testid="tree-node"]');
const validationText = () => page.getByTestId('validation-panel').innerText();

try {
  await page.goto(`${baseUrl}?mode=editor`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1900);
  check((await page.locator('h1').first().innerText()).includes('页面配置编辑器'), '编辑器入口 ?mode=editor 正常打开');
  await page.locator('.ag-center-cols-container .ag-row').first().waitFor({ timeout: 10000 });
  check((await page.locator('.ag-center-cols-container .ag-row').count()) > 0, '实时预览通过 mock transport 渲染表格数据');
  check((await validationText()).includes('校验通过'), '示例配置通过 serializableOnly 校验');
  await shot(page, 'editor-initial.png');

  // Select table content node and edit a text property.
  await treeNodes().filter({ hasText: '表格 · 台账列表' }).first().click();
  await page.waitForTimeout(250);
  const tableTitle = page.getByLabel('表格标题');
  check((await tableTitle.count()) === 1, '选中表格节点后右侧出现属性表单');
  await tableTitle.fill('已编辑台账');
  await page.waitForTimeout(600);
  check((await page.getByTestId('editor-preview').innerText()).includes('已编辑台账'), '修改表格标题后预览实时更新');
  check((await validationText()).includes('校验通过'), '属性编辑后仍通过校验');

  // Edit column title & add a column.
  const beforeColumns = await page.getByLabel(/列 \d+ 标题/).count();
  await page.getByLabel('列 2 标题').fill('产品（已改）');
  await page.waitForTimeout(500);
  check((await page.getByTestId('editor-preview').innerText()).includes('产品（已改）'), '编辑列标题同步到预览');
  await page.getByRole('button', { name: '添加列', exact: true }).click();
  await page.waitForTimeout(400);
  check((await page.getByLabel(/列 \d+ 标题/).count()) === beforeColumns + 1, '表格列可以新增');

  // Add a content item to the page.
  const pageNode = page.locator('[data-testid="tree-node"][data-kind="page"]').first();
  await pageNode.click();
  await page.waitForTimeout(200);
  const beforeNodes = await treeNodes().count();
  await page.getByTestId('add-content-divider').click();
  await page.waitForTimeout(350);
  check((await treeNodes().count()) === beforeNodes + 1, '页面选中后可添加内容项（分隔线）');
  check((await validationText()).includes('校验通过'), '添加分隔线后校验仍通过');

  // Add an action inside rowComponents.
  await treeNodes().filter({ hasText: /^内容操作行/ }).first().click();
  await page.waitForTimeout(250);
  const beforeActionNodes = await page.locator('[data-testid="tree-node"][data-kind="action"]').count();
  await page.getByTestId('add-action-left-EffectButton').click();
  await page.waitForTimeout(500);
  check(
    (await page.locator('[data-testid="tree-node"][data-kind="action"]').count()) === beforeActionNodes + 1,
    '操作行选中后可添加动作',
  );
  check((await page.getByTestId('editor-preview').innerText()).includes('新按钮'), '新增动作出现在实时预览');
  check((await validationText()).includes('校验通过'), '添加动作后校验仍通过');

  // Select the newly added action, edit its text, and inspect nested modal page node.
  await page.locator('[data-testid="tree-node"][data-kind="action"]').filter({ hasText: '新按钮' }).first().click();
  await page.waitForTimeout(200);
  await page.getByLabel('按钮文字').fill('立即核对');
  await page.waitForTimeout(500);
  check((await page.getByTestId('editor-preview').innerText()).includes('立即核对'), '编辑动作文字同步到预览');
  const nestedPage = treeNodes().filter({ hasText: '示例说明' }).first();
  check((await nestedPage.count()) === 1, 'ModalButton 嵌套页面出现在结构树');
  await nestedPage.click();
  await page.waitForTimeout(250);
  check((await page.getByLabel('页面名称').inputValue()) === 'editor-help', '嵌套页面可选中并编辑页面属性');
  await shot(page, 'editor-nested-page.png');

  // Invalid JSON should be rejected with structured issue feedback.
  await page.getByRole('button', { name: 'JSON', exact: true }).click();
  await page.waitForTimeout(200);
  const jsonArea = page.getByLabel('完整页面 JSON');
  check((await jsonArea.count()) === 1, 'JSON 视图可用');
  await jsonArea.fill('{"page":{"content":[{"type":"bad"}]}}');
  await page.getByRole('button', { name: '应用 JSON' }).click();
  await page.waitForTimeout(250);
  const jsonError = await page.getByTestId('json-error').innerText();
  check(jsonError.includes('UNKNOWN_CONTENT_TYPE'), '应用非法 JSON 时显示结构化校验错误');
  check((await validationText()).includes('校验通过'), '非法 JSON 未覆盖当前有效配置');
  await shot(page, 'editor-json-error.png');

  // Reset restores the serializable sample and visual preview.
  await page.getByRole('button', { name: '重置示例' }).click();
  await page.waitForTimeout(900);
  check((await validationText()).includes('校验通过'), '重置示例后校验通过');
  check((await treeNodes().filter({ hasText: '表格 · 台账列表' }).count()) === 1, '重置示例恢复初始结构树');
  check(!(await page.getByTestId('editor-preview').innerText()).includes('已编辑台账'), '重置示例恢复预览内容');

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
  console.log('\nAll PageRuntime editor e2e checks passed.');
}
