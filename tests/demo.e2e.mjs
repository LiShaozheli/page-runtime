import { launchContext } from './e2e-helper.mjs';

const { page, baseUrl, check, shot, finish } = await launchContext({
  port: 5191,
  defaultBaseUrl: 'http://127.0.0.1:5191/',
});

const main = page.getByTestId('demo-main');
const rowCount = () => main.locator('.ag-row').count();
const storeText = () => page.getByTestId('ledger-store-status').innerText();

try {
  await page.goto(`${baseUrl}?demo=ledger`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.ag-row', { timeout: 20000 });
  await page.waitForTimeout(500);
  await shot(page, 'rebuild-demo-initial.png');

  check((await page.title()).includes('PageRuntime'), '页面标题为 PageRuntime');
  check((await rowCount()) === 6, '初始台账 6 行');
  let status = await storeText();
  check(
    status.includes('就绪') && status.includes('共 6 条') && status.includes('字典项：4'),
    'Store 状态显示就绪 / 共 6 条 / 字典项 4',
  );

  // search/reset through runtime commands
  await main.getByPlaceholder('台账名称或编码').fill('二号');
  await main.getByRole('button', { name: /查\s*询/ }).click();
  await page.waitForFunction(
    () => document.querySelectorAll('.ag-row').length === 2,
    { timeout: 15000 },
  );
  check((await rowCount()) === 2, '搜索“二号”得到 2 行');
  status = await storeText();
  check(status.includes('当前筛选：二号') && status.includes('共 2 条'), 'Store 同步关键字和总数');

  await main.getByRole('button', { name: /重\s*置/ }).click();
  await page.waitForFunction(
    () => document.querySelectorAll('.ag-row').length === 6,
    { timeout: 15000 },
  );
  check((await rowCount()) === 6, '重置搜索恢复 6 行');

  // empty selection error path
  await main.getByRole('button', { name: '核对选中行' }).click();
  await page.waitForTimeout(500);
  check(
    (await page.locator('body').innerText()).includes('请先勾选数据'),
    '未勾选时核对动作给出失败提示',
  );

  // select first row and verify in-cell action receives record
  const firstRow = main.locator('.ag-row').first();
  const selectionCell = page.locator('.ag-cell[col-id="ag-Grid-SelectionColumn"]').first();
  const checkboxCount = await selectionCell.locator('input[type="checkbox"], .ag-checkbox-input').count();
  if (checkboxCount > 0) {
    await selectionCell.locator('input[type="checkbox"], .ag-checkbox-input').first().click();
  } else {
    await firstRow.locator('.ag-checkbox').first().click();
  }
  await page.waitForTimeout(300);
  await main.getByRole('button', { name: '核对选中行' }).click();
  await page.waitForTimeout(500);
  check(
    (await page.locator('body').innerText()).includes('已核对 1 行'),
    '勾选 1 行后核对动作读取 selectedRows 成功',
  );
  await shot(page, 'rebuild-demo-selected.png');

  // in-cell EffectButton with Popconfirm
  const firstCode = (await firstRow.locator('.ag-cell[col-id="code"]').innerText()).trim();
  await firstRow.getByRole('button', { name: /核\s*对/ }).click();
  await page.waitForTimeout(300);
  const confirmButtons = page.getByRole('button', { name: /确\s*定/ });
  if ((await confirmButtons.count()) > 0) {
    await confirmButtons.last().click();
  }
  await page.waitForTimeout(700);
  check(
    (await page.locator('body').innerText()).includes(`已核对 ${firstCode}`),
    `行内 EffectButton 通过 record 执行成功（${firstCode}）`,
  );

  // create ledger via ModalForm + refresh
  await main.getByRole('button', { name: '新建台账' }).click();
  await page.getByLabel('台账名称').fill('示例三号');
  const amountInput = page.getByLabel('金额');
  if ((await amountInput.count()) > 0) {
    await amountInput.fill('200000');
  }
  await page.getByRole('button', { name: /确\s*定/ }).last().click();
  await page.waitForFunction(
    () => document.querySelectorAll('.ag-row').length === 7,
    { timeout: 20000 },
  );
  check((await rowCount()) === 7, '新建台账后刷新为 7 行');
  status = await storeText();
  check(status.includes('共 7 条'), '新建后 Store totalCount 同步为 7');
  check((await page.locator('body').innerText()).includes('示例三号'), '新台账名称出现在表格中');

  // drawer overview from toolbar ModalButton
  await main.getByRole('button', { name: '组合概览' }).click();
  await page.waitForTimeout(700);
  let body = await page.locator('body').innerText();
  check(
    body.includes('组合概览') && body.includes('台账数量') && body.includes('资产合计'),
    '工具条 ModalButton 打开嵌套页面并读取页面数据',
  );
  check(body.includes('拥有独立的页面级 store'), '嵌套页面提示可见');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // row detail drawer receives record as nested dataSource
  await main.locator('.ag-row').first().getByRole('button', { name: /详\s*情/ }).click();
  await page.waitForTimeout(700);
  body = await page.locator('body').innerText();
  check(
    body.includes('台账详情') && body.includes('L001') && body.includes('示例一号'),
    '行内 ModalButton 把 record 作为嵌套页面显式数据源',
  );
  await shot(page, 'rebuild-demo-detail.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // BatchHandling uses selectedRows and refreshes page
  // Refresh after ModalForm cleared the selection; select again for the batch flow.
  const batchSelectionCell = page.locator('.ag-cell[col-id="ag-Grid-SelectionColumn"]').first();
  const batchCheckboxCount = await batchSelectionCell.locator('input[type="checkbox"], .ag-checkbox-input').count();
  if (batchCheckboxCount > 0) {
    await batchSelectionCell.locator('input[type="checkbox"], .ag-checkbox-input').first().click();
  } else {
    await main.locator('.ag-row').first().locator('.ag-checkbox').first().click();
  }
  await page.waitForTimeout(300);
  await main.getByRole('button', { name: '批量归档' }).click();
  await page.waitForTimeout(400);
  check(
    (await page.locator('body').innerText()).includes('确认处理选中的'),
    'BatchHandling 打开确认弹窗',
  );
  await page.getByRole('button', { name: /确\s*定/ }).last().click();
  await page.waitForTimeout(900);
  check(
    (await page.locator('body').innerText()).includes('已归档'),
    'BatchHandling 成功后触发页面刷新并提示',
  );
  await shot(page, 'rebuild-demo-final.png');
} catch (error) {
  console.error(error);
  check(false, `未捕获异常: ${error.message}`);
} finally {
  await finish('demo');
}
