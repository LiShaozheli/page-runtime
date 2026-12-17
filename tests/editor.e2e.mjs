import { launchContext } from './e2e-helper.mjs';

const { page, baseUrl, check, shot, finish } = await launchContext({
  port: 5192,
  defaultBaseUrl: 'http://127.0.0.1:5192/?mode=editor',
});

const rowCount = () => page.locator('.ag-row').count();

try {
  const url = baseUrl.includes('?') ? baseUrl : `${baseUrl}?mode=editor`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.ag-row', { timeout: 20000 });
  await page.waitForTimeout(500);
  await shot(page, 'rebuild-editor-initial.png');

  check((await page.locator('body').innerText()).includes('配置式编辑器'), '编辑器入口标题存在');
  check((await rowCount()) === 5, 'Editor 实时预览通过 preview transport 显示 5 行');
  check((await page.getByTestId('editor-validation').innerText()).includes('校验通过'), '示例配置通过可序列化校验');
  let body = await page.locator('body').innerText();
  check(body.includes('表格 · 4 列') && body.includes('ModalButton · 详情'), '结构树包含表格列与嵌套动作');

  // Edit table column title through node JSON and see live preview update
  const tableNode = page.locator('.editor-tree-node', { hasText: '表格 · 4 列' }).first();
  await tableNode.click();
  await page.waitForTimeout(300);
  const nodeJson = page.getByLabel('节点 JSON');
  const original = await nodeJson.inputValue();
  check(original.includes('台账名称'), '选中表格节点后显示节点 JSON');
  const nextJson = original
    .replace('"title": "表格 · 4 列"', '"title": "表格 · 4 列"')
    .replace('"title": "台账名称"', '"title": "产品名称"');
  const tableOnly = nextJson.includes('产品名称');
  if (tableOnly) {
    await nodeJson.fill(nextJson);
    await page.getByRole('button', { name: '应用节点 JSON' }).click();
    await page.waitForTimeout(700);
    check(
      (await page.locator('body').innerText()).includes('产品名称'),
      '修改列标题后实时预览同步更新',
    );
    check(
      (await page.getByTestId('editor-validation').innerText()).includes('校验通过'),
      '属性编辑后仍通过校验',
    );
  } else {
    // fallback: edit whole JSON for the same assertion
    await page.getByRole('button', { name: '整页 JSON' }).click();
    const whole = page.getByLabel('整页 JSON');
    const full = (await whole.inputValue()).replace('台账名称', '产品名称');
    await whole.fill(full);
    await page.getByRole('button', { name: '应用 JSON' }).click();
    await page.waitForTimeout(700);
    check((await page.locator('body').innerText()).includes('产品名称'), '修改列标题后实时预览同步更新');
  }

  // invalid whole JSON keeps the previous valid config and shows feedback
  await page.getByRole('button', { name: '整页 JSON' }).click();
  await page.waitForTimeout(300);
  const whole = page.getByLabel('整页 JSON');
  await whole.fill('{ "content": [');
  await page.getByRole('button', { name: '应用 JSON' }).click();
  await page.waitForTimeout(300);
  check(
    (await page.getByTestId('editor-json-error').innerText()).includes('JSON 解析失败'),
    '非法整页 JSON 显示解析错误',
  );
  await page.getByRole('button', { name: '可视化预览' }).click();
  await page.waitForTimeout(500);
  check((await rowCount()) === 5, '非法 JSON 未覆盖当前有效配置');
  check((await page.locator('body').innerText()).includes('产品名称'), '非法输入后仍保留已生效的列标题');
  await shot(page, 'rebuild-editor-invalid-json.png');

  // structured column property editing + undo/redo
  await page.locator('.editor-tree-node', { hasText: '编码' }).first().click();
  await page.getByLabel('列标题').fill('台账编码');
  await page.waitForTimeout(700);
  check((await page.locator('body').innerText()).includes('台账编码'), '结构化表单修改列标题同步预览');
  check(
    (await page.getByTestId('editor-validation').innerText()).includes('校验通过'),
    '结构化编辑后仍通过校验',
  );
  await page.getByRole('button', { name: /撤\s*销/ }).click();
  await page.waitForTimeout(600);
  check(!(await page.locator('body').innerText()).includes('台账编码'), '撤销恢复列标题');
  await page.getByRole('button', { name: /重\s*做/ }).click();
  await page.waitForTimeout(600);
  check((await page.locator('body').innerText()).includes('台账编码'), '重做恢复结构化修改');

  // add column, add action, delete action
  await page.locator('.editor-tree-node', { hasText: '表格 · 4 列' }).first().click();
  await page.getByRole('button', { name: '添加列' }).click();
  await page.waitForTimeout(600);
  check(
    (await page.locator('body').innerText()).includes('表格 · 5 列'),
    '结构化添加列后结构树与预览同步',
  );
  await page.getByRole('button', { name: /撤\s*销/ }).click();
  await page.waitForTimeout(500);
  check(
    (await page.locator('body').innerText()).includes('表格 · 4 列'),
    '撤销添加列恢复表格结构',
  );
  await page.locator('.editor-tree-node', { hasText: 'EffectButton · 核对选中行' }).first().click();
  await page.getByRole('button', { name: '在后面添加动作' }).click();
  await page.waitForTimeout(500);
  check((await page.locator('body').innerText()).includes('EffectButton · 新动作'), '可在动作后添加新动作');
  await page.getByRole('button', { name: '删除节点' }).click();
  await page.waitForTimeout(500);
  check(!(await page.locator('body').innerText()).includes('EffectButton · 新动作'), '可删除选中的动作');

  // reset
  await page.getByRole('button', { name: '重置示例' }).click();
  await page.waitForTimeout(900);
  check((await page.locator('body').innerText()).includes('台账名称'), '重置示例恢复原始结构树与预览');
  check((await page.getByTestId('editor-validation').innerText()).includes('校验通过'), '重置示例后校验通过');
} catch (error) {
  console.error(error);
  check(false, `未捕获异常: ${error.message}`);
} finally {
  await finish('editor');
}
