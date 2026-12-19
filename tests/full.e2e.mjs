import { launchContext } from './e2e-helper.mjs';

const { page, baseUrl, check, shot, finish } = await launchContext({
  port: 5194,
  defaultBaseUrl: 'http://127.0.0.1:5194/?demo=full',
});

const url = (search) => `${baseUrl}${search.startsWith('?') ? search : `?${search}`}`;
const formItem = (label) =>
  page
    .locator('.ant-form-item')
    .filter({ has: page.locator('.ant-form-item-label', { hasText: label }) })
    .first();
const closeModal = async () => {
  await page.locator('.ant-modal-close').first().click();
  await page.waitForTimeout(650);
};

try {
  await page.goto(url('?demo=full'), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.ag-row', { timeout: 30000 });
  await page.waitForTimeout(900);
  await shot(page, 'full-demo-initial.png');

  const body = await page.locator('body').innerText();
  check(body.includes('全功能总览'), '全功能总览为默认入口');
  check((await page.locator('.ag-row').count()) === 5, '根页面请求 / 分页表格渲染 5 行');
  check((await page.getByTestId('full-pool-tree').count()) === 0, '多层数据联动在弹窗中呈现，主页面不直接内嵌工作台');
  for (const label of [
    '核对选中行',
    '批量归档',
    '导入台账',
    '导出当前页',
    '多层数据联动（弹窗）',
    '更多操作',
    '新建台账',
  ]) {
    check(body.includes(label), `工具栏包含 ${label}`);
  }

  await formItem('客户号').locator('.ant-select').click();
  await page.waitForTimeout(450);
  const partyOptions = await page.locator('.ant-select-item-option').allInnerTexts();
  check(partyOptions.includes('C001'), '查询表单 valueEnum(datas) 渲染主体主数据');
  await page.locator('.ant-select-item-option', { hasText: 'C001' }).first().click();
  await page.waitForTimeout(450);
  check((await formItem('客户名称').locator('.ant-select').innerText()).includes('客户甲'), '选客户号后客户名称自动回填');
  await formItem('产品类别').locator('.ant-select').click();
  await page.waitForTimeout(550);
  const categoryOptions = await page.locator('.ant-select-item-option').allInnerTexts();
  check(categoryOptions.some((text) => text.includes('示例增强')), '动态 options 函数加载产品类别');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: '多层数据联动（弹窗）' }).click();
  await page.waitForTimeout(1100);
  await shot(page, 'full-demo-linkage-modal.png');
  const modalBody = await page.locator('body').innerText();
  check(modalBody.includes('数据池工作台') && modalBody.includes('Tabs 说明'), '多层数据联动通过弹窗内的 Tabs 工作台呈现');
  check((await page.getByTestId('full-linkage-readout').innerText()).includes('客户=示例客户一'), '工作台父节点初始化 values');
  const tree = await page.getByTestId('full-pool-tree').innerText();
  check(tree.includes('全功能孙页') && tree.includes('子页 A') && tree.includes('子页 B'), '数据池树包含工作台父节点与子 / 孙节点');
  check(tree.includes('[modal]') && tree.includes('/page'), '弹窗打开时注册 modal 节点');

  await page.getByRole('tab', { name: 'Tabs 说明' }).click();
  await page.waitForTimeout(400);
  check((await page.getByTestId('full-linkage-notes').count()) === 1, '弹窗内可切换到第二个 Tabs 页签');
  await page.getByRole('tab', { name: '数据池工作台' }).click();
  await page.waitForTimeout(700);
  check(
    (await page.getByTestId('full-linkage-readout').innerText()).includes('客户=示例客户一'),
    '切回工作台后父节点 values 保持并重新挂载子 / 孙节点',
  );

  await page.getByRole('button', { name: '父级写孙页备注' }).click();
  await page.waitForTimeout(250);
  check(
    (await page.getByTestId('full-linkage-readout').innerText()).includes('孙页备注=父级跨层写入孙页备注'),
    '父级直写孙页 values 反映在父工作台 readout',
  );
  check(
    (await page.getByTestId('full-grandchild-readout').innerText()).includes('本页备注=父级跨层写入孙页备注'),
    '父级直写孙页 values 反映在孙 readout',
  );

  await page.getByLabel('全功能·孙页审批备注').fill('孙页手写备注');
  await page.waitForTimeout(200);
  check(
    (await page.getByTestId('full-linkage-readout').innerText()).includes('孙页备注=孙页手写备注'),
    '孙页输入实时回写父节点',
  );
  await page.getByRole('button', { name: '孙页确认通过' }).click();
  await page.waitForTimeout(200);
  check((await page.getByTestId('full-linkage-readout').innerText()).includes('审批=已通过'), '孙页回写父节点审批状态');

  await page.getByRole('button', { name: '子页 B 将风险改为 R1' }).click();
  await page.waitForTimeout(200);
  check((await page.getByTestId('full-child-a-readout').innerText()).includes('风险=R1'), '子页 B 修改父风险同步子页 A');
  await page.getByRole('button', { name: '子页 A 改客户' }).click();
  await page.waitForTimeout(200);
  check(
    (await page.getByTestId('full-child-b-readout').innerText()).includes('客户=示例客户二'),
    '子页 A 修改父客户同步子页 B',
  );

  await page.getByRole('button', { name: '父级替换子页 B 数据源' }).click();
  await page.waitForTimeout(250);
  check(
    (await page.getByTestId('full-child-b-datasource').innerText()).includes('父级通过数据池替换子页 B 的 dataSource'),
    '父级替换子页 B 的 state.dataSource 生效',
  );

  await page.getByRole('button', { name: '提交数据池草稿' }).click();
  await page.waitForTimeout(450);
  const afterSubmit = await page.getByTestId('full-linkage-readout').innerText();
  check(
    afterSubmit.includes('状态=已提交') && afterSubmit.includes('最近动作=已提交') && afterSubmit.includes('孙页备注='),
    '父级动作读取父与孙页长链并写回父节点',
  );

  await closeModal();
  check(!(await page.getByTestId('full-pool-tree').isVisible().catch(() => false)), '关闭弹窗递归注销工作台与子 / 孙节点');

  check(
    (await page.locator('a.demo-editor-link').getAttribute('href')) === '?demo=full&mode=editor',
    '打开配置编辑器链接携带当前 demo 参数',
  );

  await page.goto(url('?demo=full&mode=editor'), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.editor-tree-node', { timeout: 30000 });
  await page.waitForTimeout(900);
  await shot(page, 'full-demo-editor.png');
  const editorBody = await page.locator('body').innerText();
  check(editorBody.includes('正在编辑当前 Demo：全功能总览'), '从当前 Demo 进入编辑器时加载的是该 Demo 配置');
  check(editorBody.includes('当前编辑的是 Demo 的完整配置'), '代码扩展型 Demo 显示保真编辑说明');
  check((await page.getByTestId('editor-validation').innerText()).includes('校验通过：完整配置'), '完整 Demo 配置通过结构校验');
  check((await page.locator('.ag-row').count()) === 5, '编辑器实时预览渲染当前 Demo 的数据表');
  check((await page.getByTestId('editor-code-node-notice').count()) === 1, '代码扩展型 Demo 隐藏节点 JSON 编辑');

  const preview = page.getByTestId('editor-preview');
  await preview.getByRole('button', { name: '多层数据联动（弹窗）' }).click();
  await page.waitForTimeout(1100);
  check(
    (await page.getByTestId('full-linkage-readout').innerText()).includes('客户=示例客户一'),
    '编辑器预览保留数据池弹窗工作台与初始化 values',
  );
  await closeModal();

  await page.locator('.editor-tree-node', { hasText: '编码' }).first().click();
  await page.waitForTimeout(350);
  await page.getByLabel('列标题').fill('台账编码');
  await page.waitForTimeout(800);
  check((await preview.innerText()).includes('台账编码'), '结构化编辑列标题实时更新当前 Demo 预览');
  check((await page.getByTestId('editor-validation').innerText()).includes('校验通过：完整配置'), '编辑后完整 Demo 仍通过校验');
  await preview.getByRole('button', { name: '多层数据联动（弹窗）' }).click();
  await page.waitForTimeout(1100);
  check((await page.getByTestId('full-linkage-readout').count()) === 1, '编辑后数据池弹窗与代码节点仍然保留');
  await closeModal();
  await page.getByRole('button', { name: /撤\s*销/ }).click();
  await page.waitForTimeout(750);
  const previewText = await preview.innerText();
  check(previewText.includes('编码') && !previewText.includes('台账编码'), '撤销恢复列标题');
  await page.getByRole('button', { name: '重置当前 Demo' }).click();
  await page.waitForTimeout(600);
  check((await page.getByTestId('editor-back-to-demo').count()) === 1, '编辑器提供返回当前 Demo 入口');
} catch (error) {
  check(false, `未捕获异常：${error instanceof Error ? error.message : String(error)}`);
}

await finish('full');
