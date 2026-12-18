import fs from 'node:fs';
import { launchContext } from './e2e-helper.mjs';
const pkgVersion = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;

const { page, baseUrl, check, shot, finish } = await launchContext({
  port: 5194,
  defaultBaseUrl: 'http://127.0.0.1:5194/',
});
const main = page.getByTestId('demo-main');
const waitText = (text, timeout = 15000) =>
  page.waitForFunction(
    (expected) => document.body.innerText.includes(expected),
    text,
    { timeout },
  );
const openDemo = async (key) => {
  await page.getByTestId(`demo-nav-${key}`).click();
  await page.waitForTimeout(650);
};
const visibleModal = () => page.locator('[role="dialog"]:visible').last();

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('[data-testid="demo-nav-forms"]', { timeout: 20000 });
  check(
    (await page.locator('.demo-top').innerText()).includes(`PageRuntime ${pkgVersion}`),
    'Demo 顶栏版本号由 package.json 经构建占位符注入',
  );
  check(
    (await page.locator('.demo-nav-item').count()) >= 12,
    'Gallery 导航包含全部模块（>=12 项）',
  );

  // ---------- forms ----------
  await openDemo('forms');
  await waitText('requestList 选项：4');
  await main.locator('.ag-row').first().waitFor({ timeout: 15000 });
  check((await main.locator('.ag-row').count()) === 1, 'SearchForm 初始请求渲染表格一行');
  await main.getByTestId('search-form-toggle').click();
  await page.waitForTimeout(250);
  check((await main.getByPlaceholder('备注').count()) === 0, 'SearchForm 折叠隐藏第 5 个及之后的字段');
  await main.getByTestId('search-form-toggle').click();
  await page.waitForTimeout(250);
  await main.getByPlaceholder('输入后提交，动态选项按它过滤').fill('远山');
  await main.getByRole('button', { name: /查\s*询/ }).click();
  await waitText('"keyword":"远山"');
  const formsProbe = await main.getByTestId('forms-probe').innerText();
  check(formsProbe.includes('"keyword":"远山"'), 'SearchForm 查询提交 formData 并回显');
  const categorySelect = main.getByLabel('产品类别（动态 options）');
  await categorySelect.click();
  await page.waitForTimeout(700);
  const visibleCategoryOptions = await page
    .locator('.ant-select-item-option-content:visible')
    .allInnerTexts();
  check(
    visibleCategoryOptions.length === 1 && visibleCategoryOptions[0] === '远山增强',
    'SearchForm 动态 options 随已提交关键字刷新过滤',
  );
  const option = page.getByText('远山增强', { exact: true }).last();
  const optionVisible = await option.isVisible().catch(() => false);
  if (optionVisible) {
    await option.click();
    await main.getByRole('button', { name: /查\s*询/ }).click();
    await waitText('"category":"growth"');
    check(true, 'SearchForm 动态 options 加载并可提交');
  } else {
    check(false, 'SearchForm 动态 options 加载并可提交');
  }
  await main.getByRole('button', { name: /重\s*置/ }).click();
  await page.waitForTimeout(600);
  check((await main.getByTestId('forms-probe').innerText()).includes('formData：{}'), 'SearchForm 重置清空 formData');
  await shot(page, 'gallery-forms.png');

  // ---------- table ----------
  await openDemo('table');
  await main.locator('.ag-row').first().waitFor({ timeout: 15000 });
  await waitText('共 12 条 · 第 1 页 / 每页 5');
  check((await main.locator('.ag-row').count()) === 5, '分页表格初始每页 5 条');
  check((await main.innerText()).includes('91.00'), 'AgTable format=N2 按两位小数格式化数值');
  await main.getByRole('button', { name: '读取主表 gridApi 行数' }).click();
  await waitText('主表当前渲染行数：5');
  check(true, '工具栏动作能读取主表 gridApi');
  await main.getByRole('button', { name: '查看行' }).first().click();
  await waitText('当前行：Alpha 组合');
  check(true, '行内 EffectButton 读取 record');
  await main.locator('.ant-pagination-item').filter({ hasText: /^2$/ }).click();
  await waitText('第 2 页 / 每页 5');
  await waitText('Zeta 成长');
  check(
    (await main.getByTestId('table-probe').innerText()).includes('第 2 页') &&
      (await main.locator('.ag-row').count()) === 5,
    '分页切到第 2 页并加载第 6-10 条数据',
  );
  await main.getByPlaceholder('例如：远山 / T00').fill('Alpha');
  await main.getByRole('button', { name: /查\s*询/ }).click();
  await waitText('共 1 条 · 第 1 页 / 每页 5');
  check((await main.locator('.ag-row').count()) === 1, '分页表格搜索后回到第 1 页且只剩 1 行');
  await shot(page, 'gallery-table.png');

  // ---------- multi-table ----------
  await openDemo('multi-table');
  await waitText('左表：0 条 / 右表：0 条');
  await main.locator('.ag-root-wrapper').first().waitFor({ timeout: 15000 });
  check((await main.locator('.ag-root-wrapper').count()) === 2, '多表页面渲染两张 AgTable');
  const grids = main.locator('.ag-root-wrapper');
  for (const index of [0, 1]) {
    const checkbox = grids
      .nth(index)
      .locator('.ag-cell[col-id="ag-Grid-SelectionColumn"] input[type="checkbox"], .ag-cell[col-id="ag-Grid-SelectionColumn"] .ag-checkbox-input')
      .first();
    if ((await checkbox.count()) > 0) await checkbox.click();
    else await grids.nth(index).locator('.ag-row').first().locator('.ag-checkbox').first().click();
    await page.waitForTimeout(300);
  }
  await waitText('左表：1 条 / 右表：1 条');
  check(true, '两张表的勾选互不覆盖（selectedRowsByTable 分桶）');
  await main.getByRole('button', { name: '读取主表 gridApi 行数' }).click();
  await waitText('工具栏主表渲染行数：3');
  check(true, '工具栏动作解析到首个注册的主表（leftTable）');
  await grids.nth(0).locator('.ag-row').first().getByRole('button', { name: '读左表行数' }).click();
  await waitText('左表 gridApi 渲染行数：3');
  check(true, '左表行内动作拿到 leftTable 的 gridApi');
  await grids.nth(1).locator('.ag-row').first().getByRole('button', { name: '读右表行数' }).click();
  await waitText('右表 gridApi 渲染行数：2');
  check(true, '右表行内动作拿到 rightTable 的 gridApi');
  await shot(page, 'gallery-multi-table.png');

  // ---------- layout ----------
  await openDemo('layout');
  await waitText('权益持仓');
  await waitText('固收与现金');
  check(
    (await page.getByTestId('nested-column').count()) >= 3,
    'GridLayout 两栏 + NewCollapse 默认展开面板各自渲染独立嵌套页面',
  );
  check((await main.innerText()).includes('总资产'), 'Descriptions 显示 summary 切片字段');
  check((await page.getByTestId('nested-column').first().innerText()).includes('权益持仓'), '嵌套页面通过显式 dataSource/dataKey 取数');
  await shot(page, 'gallery-layout.png');

  // ---------- tabs ----------
  await openDemo('tabs');
  await waitText('当前 activeTabKey=0');
  await waitText('数据行：3');
  check((await main.locator('.ag-row').count()) === 3, 'Tabs 初始页签加载 3 行');
  await page.getByRole('tab', { name: '固收台账' }).click();
  await waitText('当前 activeTabKey=1');
  await waitText('数据行：2');
  await waitText('现金管理一号');
  check((await main.locator('.ag-row').count()) === 2, '切换 Tabs 重置并按新页面请求加载 2 行');
  await page.getByRole('tab', { name: '权益台账' }).click();
  await waitText('当前 activeTabKey=0');
  await waitText('价值发现一号');
  check(true, '切回 Tab A 重新加载原页面数据');
  await shot(page, 'gallery-tabs.png');

  // ---------- effect button ----------
  await openDemo('effect-button');
  await waitText('"source":"effect-page"');
  await main.getByRole('button', { name: '成功并刷新页面' }).click();
  await waitText('成功动作已完成');
  check(
    (await page.locator('body').innerText()).includes('"action":"success"'),
    'EffectButton 成功回调收到请求结果，refreshOnSuccess 刷新页面',
  );
  await main.getByRole('button', { name: '只读成功（默认不刷新）' }).click();
  await waitText('只读动作成功（refreshOnSuccess 默认 false）');
  check(true, 'EffectButton 默认不刷新页面');
  await main.getByRole('button', { name: '带确认' }).click();
  await waitText('确认执行这个动作？');
  await page.getByRole('button', { name: /确\s*定/ }).last().click();
  await waitText('确认动作已完成');
  check(true, 'EffectButton confirmText 弹出 Popconfirm 后执行');
  await main.getByRole('button', { name: '模拟失败' }).click();
  await waitText('模拟服务失败（用于演示错误提示）');
  await page.waitForTimeout(300);
  check(!(await page.locator('body').innerText()).includes('失败动作不应该触发 onSuccess'), 'EffectButton 失败不触发 onSuccess');
  await main.getByRole('button', { name: '延迟动作（450ms）' }).click();
  await waitText('延迟动作完成');
  check(true, 'EffectButton 延迟动作完成后提示');
  check(await main.getByRole('button', { name: '禁用动作' }).isDisabled(), 'EffectButton disabled 禁用按钮');
  await shot(page, 'gallery-effect-button.png');

  // ---------- modal button ----------
  await openDemo('modal-button');
  await main.getByRole('button', { name: '提交嵌套页最新值' }).click();
  await waitText('嵌套页面数据：（初始为空）');
  await page.getByRole('button', { name: /设为\s*B/ }).click();
  await waitText('嵌套页面数据：嵌套值 B');
  const submitModal = visibleModal();
  await submitModal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('已提交嵌套最新数据');
  check(
    (await page.locator('body').innerText()).includes('"value":"嵌套值 B"'),
    'ModalButton request 提交嵌套运行时最新 dataSource 作为 arg',
  );
  await main.getByRole('button', { name: '抽屉查看嵌套概览' }).click();
  await waitText('抽屉内是一个独立 ReportPage');
  check(true, 'ModalButton shellType=drawer 渲染嵌套页面');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await main.getByRole('button', { name: '普通弹窗（无 request）' }).click();
  await waitText('没有 request 时');
  const footerClose = visibleModal().locator('.ant-modal-footer button');
  check(
    (await footerClose.count()) === 1 &&
      (await footerClose.innerText()).replace(/\s/g, '') === '关闭',
    'ModalButton 无 request 时显示单个关闭按钮',
  );
  await footerClose.click();
  await shot(page, 'gallery-modal-button.png');

  // ---------- modal form ----------
  await openDemo('modal-form');
  await waitText('页面刷新状态：就绪');
  await main.getByRole('button', { name: '新建（成功并刷新）' }).click();
  let modal = visibleModal();
  await modal.getByRole('button', { name: /确\s*定/ }).click();
  await page.waitForTimeout(400);
  await waitText('请填写台账名称');
  check(true, 'ModalForm 必填校验拦截空提交');
  await modal.getByLabel('台账名称').fill('远山三号');
  await modal.getByLabel('产品类别').click();
  await page.waitForTimeout(500);
  await page.getByText('远山增强', { exact: true }).last().click();
  await modal.getByLabel('初始评分').fill('90');
  await modal.getByLabel('备注').fill('来自 Demo Gallery');
  await modal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('已保存表单');
  const savedText = await page.locator('body').innerText();
  check(
    savedText.includes('远山三号') && savedText.includes('"category":"growth"') && savedText.includes('"score":90'),
    'ModalForm 动态 options 与表单值作为 arg 提交',
  );
  await page.waitForTimeout(500);
  await main.getByRole('button', { name: '提交（失败演示）' }).click();
  await waitText('提交失败演示');
  await page.waitForTimeout(250);
  modal = page.locator('[role="dialog"]:visible').filter({ hasText: '提交失败演示' }).last();
  await modal.getByLabel('台账名称').fill('失败数据');
  await modal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('模拟服务失败（用于演示错误提示）');
  await page.waitForTimeout(300);
  check(
    !(await page.locator('body').innerText()).includes('失败表单不应出现成功提示') &&
      (await page.locator('[role="dialog"]:visible').count()) >= 1,
    'ModalForm 失败不触发 onSuccess、不刷新、不关闭弹窗',
  );
  await page.keyboard.press('Escape');
  await shot(page, 'gallery-modal-form.png');

  // ---------- download / dropdown ----------
  await openDemo('download');
  let downloadPromise = page.waitForEvent('download');
  await main.getByRole('button', { name: '导出（显式 fileName）' }).click();
  let download = await downloadPromise;
  check(download.suggestedFilename() === 'explicit-export.csv', 'DownloadExcel 使用显式 fileName');
  downloadPromise = page.waitForEvent('download');
  await main.getByRole('button', { name: '导出（读取响应头文件名）' }).click();
  download = await downloadPromise;
  check(download.suggestedFilename() === '组合明细.csv', 'DownloadExcel 回退使用 Content-Disposition 文件名');
  await main.getByRole('button', { name: /更多操作/ }).click();
  await page.getByText('命令：发送默认参数').click();
  await waitText('命令结果');
  check((await page.locator('body').innerText()).includes('"cmd":"ping"'), 'DropdownButton 命令项提交默认参数');
  await main.getByRole('button', { name: /更多操作/ }).click();
  await page.getByText('命令：自定义 arg 覆盖').click();
  await waitText('自定义参数结果');
  check((await page.locator('body').innerText()).includes('来自 arg 覆盖'), 'DropdownButton item.arg 覆盖主参数');
  await main.getByRole('button', { name: /更多操作/ }).click();
  downloadPromise = page.waitForEvent('download');
  await page.getByText('下载：响应头文件名').click();
  download = await downloadPromise;
  check(download.suggestedFilename() === '组合明细.csv', 'DropdownButton 下载项自动下载');
  await shot(page, 'gallery-download.png');

  // ---------- upload ----------
  await openDemo('upload');
  await main.getByRole('button', { name: '上传文件' }).click();
  modal = visibleModal();
  downloadPromise = page.waitForEvent('download');
  await modal.getByRole('button', { name: '下载导入模板' }).click();
  download = await downloadPromise;
  check(download.suggestedFilename() === 'upload-template.csv', 'UploadButton 模板下载使用响应头文件名');
  await modal.locator('input[type="file"]').setInputFiles({
    name: 'sample.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('name,product\n远山三号,稳健增强一号'),
  });
  await page.waitForTimeout(300);
  await modal.getByRole('button', { name: /上\s*传/ }).click();
  await waitText('上传成功：sample.csv');
  check(
    (await page.locator('body').innerText()).includes('上传成功：sample.csv') &&
      (await page.locator('body').innerText()).includes('字节'),
    'UploadButton FormData 上传成功并回显文件名与大小',
  );
  await page.waitForTimeout(400);
  await main.getByRole('button', { name: '上传文件' }).click();
  modal = visibleModal();
  await modal.locator('input[type="file"]').setInputFiles({
    name: 'too-big.csv',
    mimeType: 'text/csv',
    buffer: Buffer.alloc(1024 * 1024 + 16, 97),
  });
  await page.waitForTimeout(300);
  await modal.getByRole('button', { name: /上\s*传/ }).click();
  await waitText('文件大小不能超过 1 MB');
  check(true, 'UploadButton maxSizeMB 拦截超大文件');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await main.getByRole('button', { name: '带批次信息上传' }).click();
  modal = visibleModal();
  await page.waitForTimeout(300);
  await modal.locator('input[type="file"]').setInputFiles({
    name: 'batch.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('name,product\n批次样例,稳健增强一号'),
  });
  await modal.getByRole('button', { name: /上\s*传/ }).click();
  await waitText('请填写批次名称');
  check(true, 'UploadButton schemaForm 必填校验生效');
  await modal.getByLabel('批次名称').fill('2026-12 批次');
  await modal.getByRole('button', { name: /上\s*传/ }).click();
  await waitText('确认导入批次 2026-12 批次？');
  check(true, 'UploadButton confirmRequest 二次确认展示服务端返回内容');
  await page.getByRole('button', { name: /确\s*认/ }).last().click();
  await waitText('上传成功（带表单）：batch.csv / 2026-12 批次');
  check(true, 'UploadButton schemaForm 表单值与文件一起提交');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await main.getByRole('button', { name: '上传并轮询进度' }).click();
  modal = visibleModal();
  await modal.locator('input[type="file"]').setInputFiles({
    name: 'polling.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('name,product\n轮询样例,稳健增强一号'),
  });
  await modal.getByRole('button', { name: /上\s*传/ }).click();
  await waitText('上传任务完成');
  const uploadProgressText = await modal.getByTestId('upload-progress').innerText();
  check(
    uploadProgressText.includes('成功 3 / 失败 0 / 共 3 条'),
    'UploadButton 轮询进度显示成功/失败/总条数',
  );
  await waitText('上传任务完成：3/3');
  await modal.getByRole('button', { name: /完\s*成/ }).click();
  await page.waitForTimeout(400);
  await shot(page, 'gallery-upload.png');

  // ---------- batch ----------
  await openDemo('batch');
  await waitText('当前勾选 0 条 · 共 5 条 · 已归档 0 条');
  await main.locator('.ag-row').first().waitFor({ timeout: 15000 });
  check(await main.getByRole('button', { name: '批量归档', exact: true }).isDisabled(), 'BatchHandling 未勾选时禁用');
  const batchRows = main.locator('.ag-row');
  for (const index of [0, 1]) {
    const checkbox = batchRows
      .nth(index)
      .locator('.ag-checkbox-input, input[type="checkbox"]')
      .first();
    if ((await checkbox.count()) > 0) await checkbox.click();
    else await batchRows.nth(index).locator('.ag-row').click();
    await page.waitForTimeout(250);
  }
  // fallback: checkboxes live in the pinned selection column; click by grid selection cells
  if (!(await main.getByTestId('batch-probe').innerText()).includes('当前勾选 2 条')) {
    const cells = main.locator('.ag-cell[col-id="ag-Grid-SelectionColumn"]');
    for (const index of [0, 1]) {
      const input = cells.nth(index).locator('input[type="checkbox"], .ag-checkbox-input').first();
      if ((await input.count()) > 0) await input.click();
      else await cells.nth(index).click();
      await page.waitForTimeout(250);
    }
  }
  await waitText('当前勾选 2 条');
  await main.getByRole('button', { name: '批量归档', exact: true }).click();
  await waitText('确认处理选中的 2 条数据');
  await page.getByRole('button', { name: /确\s*定/ }).last().click();
  await waitText('已归档 2 条');
  await waitText('已归档 2 条 ·').catch(() => undefined);
  await page.waitForTimeout(700);
  check(
    (await main.getByTestId('batch-probe').innerText()).includes('已归档 2 条'),
    'BatchHandling 成功后刷新页面并更新归档状态',
  );
  await shot(page, 'gallery-batch.png');

  // BatchHandling progress polling
  const progressCells = main.locator('.ag-cell[col-id="ag-Grid-SelectionColumn"]');
  for (const index of [2, 3]) {
    const input = progressCells.nth(index).locator('input[type="checkbox"], .ag-checkbox-input').first();
    if ((await input.count()) > 0) await input.click();
    else await progressCells.nth(index).click();
    await page.waitForTimeout(250);
  }
  await waitText('当前勾选 2 条');
  await main.getByRole('button', { name: '批量归档（进度轮询）' }).click();
  await waitText('确认处理选中的 2 条数据？');
  await page.getByRole('button', { name: /确\s*定/ }).last().click();
  await waitText('批量处理完成');
  const progressText = await page.getByTestId('batch-progress').innerText();
  check(
    progressText.includes('发送条数：2') &&
      progressText.includes('成功条数：2') &&
      progressText.includes('失败条数：0'),
    'BatchHandling 轮询进度显示发送/成功/失败条数与完成态',
  );
  await waitText('进度任务完成：2/2 条');
  await page.getByRole('button', { name: /确\s*定/ }).last().click();
  await page.waitForTimeout(700);
  check(
    (await main.getByTestId('batch-probe').innerText()).includes('已归档 4 条'),
    'BatchHandling 进度任务完成后刷新页面并更新归档状态',
  );

  // ---------- complex linkage (ported from old yhdr pages) ----------
  await openDemo('linkage');
  await waitText('requestList 客户主数据：3 位');
  await main.locator('.ag-row').first().waitFor({ timeout: 15000 });
  check((await main.locator('.ag-row').count()) === 2, '复杂联动页初始加载 2 个客户');
  check(
    (await main.innerText()).includes('R2 中风险') && (await main.innerText()).includes('R1 低风险'),
    'AgTable valueEnum 将风险等级值映射为中文标签',
  );

  // 1) ModalForm bidirectional customer number/name + valueEnum(datas) + onValuesChange/setFieldsValue
  await main.getByRole('button', { name: '新增客户（双向联动）' }).click();
  await waitText('新增客户 · ProForm 双向联动');
  await page.waitForTimeout(250);
  let linkageModal = visibleModal();
  let linkageCombos = linkageModal.getByRole('combobox');
  await linkageCombos.nth(0).click();
  await page.waitForTimeout(350);
  const numOptions = await page.locator('.ant-select-item-option-content:visible').allInnerTexts();
  check(
    numOptions.includes('C001') && numOptions.includes('C002') && numOptions.includes('C003'),
    'ModalForm 的 valueEnum(datas) 从 requestList 读取客户号选项',
  );
  await page.locator('.ant-select-item-option-content:visible').filter({ hasText: 'C001' }).first().click();
  await page.waitForTimeout(450);
  check(
    (await linkageModal.innerText()).includes('远山资本'),
    '选择客户号后自动填充客户名称（正向联动）',
  );
  await linkageCombos.nth(1).click();
  await page.waitForTimeout(350);
  await page.locator('.ant-select-item-option-content:visible').filter({ hasText: '稳健投资' }).first().click();
  await page.waitForTimeout(450);
  check(
    (await linkageModal.innerText()).includes('C002'),
    '选择客户名称后反填客户号（反向联动 setFieldsValue）',
  );
  await linkageModal.getByLabel('备注').fill('联动测试备注');
  await linkageModal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('已保存客户：稳健投资');
  await page.waitForTimeout(700);
  check((await main.innerText()).includes('联动测试备注'), 'ModalForm 保存后刷新列表并回显最新备注');

  // 2) fieldProps(form) conditional disabled / required / clear
  await main.getByRole('button', { name: '默认参数设置（条件联动）' }).click();
  await waitText('风险默认参数 · fieldProps(form) 条件联动');
  await page.waitForTimeout(250);
  linkageModal = visibleModal();
  const frequencyInput = linkageModal.getByRole('spinbutton').first();
  check(await frequencyInput.isDisabled(), '期间期权费支付频率默认禁用（不支付）');
  await linkageModal.getByRole('combobox').nth(0).click();
  await page.waitForTimeout(350);
  await page.locator('.ant-select-item-option-content:visible').filter({ hasText: /^是$/ }).first().click();
  await page.waitForTimeout(450);
  check(!(await frequencyInput.isDisabled()), '选择支付后 fieldProps(form) 重新计算并启用频率字段');
  await linkageModal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('期间期权费支付频率必填');
  check(true, '启用后 formItemProps(form) 动态添加必填规则');
  await frequencyInput.fill('3');
  await linkageModal.getByRole('combobox').nth(1).click();
  await page.waitForTimeout(350);
  await page.locator('.ant-select-item-option-content:visible').filter({ hasText: /^标的$/ }).first().click();
  await page.waitForTimeout(450);
  const instrumentInput = linkageModal.getByRole('combobox').nth(2);
  check(!(await instrumentInput.isDisabled()), '维度选择标的后启用标的代码字段');
  await linkageModal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('标的代码必填');
  await instrumentInput.click();
  await page.waitForTimeout(350);
  await page.locator('.ant-select-item-option-content:visible').filter({ hasText: 'IF2401' }).first().click();
  await linkageModal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('默认参数已保存');
  const riskSavedText = await page.locator('body').innerText();
  check(
    riskSavedText.includes('"periodicFeeFrequency":3') &&
      riskSavedText.includes('"instrumentId":"IF2401"'),
    '条件联动表单提交包含频率和标的代码',
  );

  // 3) DownloadExcel pre-download ProForm modal + modalFormData used by descriptor query/fileName
  await main.getByRole('button', { name: '导出客户名单（下载前表单）' }).click();
  await page.waitForTimeout(450);
  linkageModal = visibleModal();
  await linkageModal.getByRole('combobox').nth(0).click();
  await page.waitForTimeout(350);
  await page.locator('.ant-select-item-option-content:visible').filter({ hasText: /^XLSX$/ }).first().click();
  await page.waitForTimeout(300);
  const linkageDownloadPromise = page.waitForEvent('download');
  await linkageModal.getByRole('button', { name: /确\s*定/ }).click();
  const linkageDownload = await linkageDownloadPromise;
  check(
    linkageDownload.suggestedFilename() === '客户名单-xlsx.csv',
    'DownloadExcel 下载前 ProForm 表单值作为 arg 传给 query 与 fileName',
  );
  await waitText('客户名单已导出');

  // 4) Row edit ModalForm setInitialValues prefill + refresh
  await main.getByRole('button', { name: '编辑' }).first().click();
  await waitText('编辑客户 · setInitialValues 回填');
  await page.waitForTimeout(400);
  linkageModal = visibleModal();
  const editModalText = await linkageModal.innerText();
  check(
    editModalText.includes('C001') && editModalText.includes('远山资本'),
    '行内 ModalForm 的 setInitialValues 从当前行回填客户号/客户名称',
  );
  await linkageModal.getByLabel('备注').fill('已编辑备注');
  await linkageModal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('已更新客户：已编辑备注');
  await page.waitForTimeout(700);
  check((await main.innerText()).includes('已编辑备注'), '行内编辑保存后刷新表格显示最新备注');

  // 4b) AgTable inline cell editing + onCellChangeRequest + required check
  const remarkCell = main.locator('.ag-cell[col-id="remark"]').first();
  await remarkCell.dblclick();
  const editInput = main.locator('.ag-cell-inline-editing input, input.ag-input-field-input').first();
  await editInput.waitFor({ timeout: 5000 });
  await editInput.fill('行内编辑备注');
  await editInput.press('Enter');
  await waitText('行内编辑备注');
  await page.waitForTimeout(600);
  check((await main.innerText()).includes('行内编辑备注'), 'AgTable 行内编辑提交 onCellChangeRequest 并刷新');

  // 5) AgTable cellRenderer: 'BetaSchemaForm' compatibility
  await main.getByText('ProForm更新', { exact: true }).first().click();
  await waitText('单元格内 ProForm 更新');
  await page.waitForTimeout(400);
  const proFormCellModal = visibleModal();
  await proFormCellModal.getByLabel('备注').fill('单元格ProForm备注');
  await proFormCellModal.getByRole('button', { name: /确\s*定/ }).click();
  await waitText('单元格ProForm备注');
  await page.waitForTimeout(600);
  check(
    (await main.innerText()).includes('单元格ProForm备注'),
    'AgTable 的 BetaSchemaForm 单元格渲染器可编辑并刷新页面',
  );
  await shot(page, 'gallery-linkage.png');

  // ---------- cross-level PageDataPool ----------
  await openDemo('cross-level');
  await waitText('客户=远山一号');
  await waitText('审批=待审批');
  await waitText('最后修改=初始化');
  check(
    (await main.getByTestId('data-pool-child-a-readout').innerText()).includes('root.客户=远山一号') &&
      (await main.getByTestId('data-pool-child-b-readout').innerText()).includes('root.客户=远山一号') &&
      (await main.getByTestId('data-pool-grandchild-readout').innerText()).includes('客户=远山一号'),
    '根 ReportPage 的初始 values 进入 root 节点，子页 A/B 与孙页都能读到',
  );
  const treeAtStart = await main.getByTestId('data-pool-tree').innerText();
  check(
    treeAtStart.includes('root [root]') &&
      treeAtStart.includes('root/content[3]/columns[0] [grid-column]') &&
      treeAtStart.includes('root/content[3]/columns[0]/content[1]/panels[0] [collapse-panel]') &&
      treeAtStart.includes('root/content[3]/columns[1] [grid-column]'),
    '数据池树按 UI 嵌套结构生成节点路径（root → GridLayout 列 → NewCollapse 面板）',
  );

  await main.getByLabel('数据池客户名称').fill('星河资本');
  await waitText('最后修改=父级输入');
  check(
    (await main.getByTestId('data-pool-root-readout').innerText()).includes('客户=星河资本') &&
      (await main.getByTestId('data-pool-child-a-readout').innerText()).includes('root.客户=星河资本') &&
      (await main.getByTestId('data-pool-child-b-readout').innerText()).includes('root.客户=星河资本') &&
      (await main.getByTestId('data-pool-grandchild-readout').innerText()).includes('客户=星河资本'),
    '父页面写 root 节点 values，子页 A/B/孙页从同一棵树实时读取',
  );

  await main.getByRole('button', { name: '父级直接写孙页备注' }).click();
  await waitText('孙页备注=父级直接写入孙页备注');
  await waitText('最后修改=父级跨层写孙页');
  check(
    (await main.getByTestId('data-pool-grandchild-readout').innerText()).includes('本页备注=父级直接写入孙页备注'),
    '父级按路径直接写入孙页节点的 values.note',
  );

  await main.getByRole('button', { name: '父级直接改子页 B 的数据源' }).click();
  await waitText('父级通过数据池替换子页 B 的 dataSource');
  await waitText('最后修改=父级改子页 B');
  check(
    (await main.getByTestId('data-pool-child-b-datasource').innerText()).includes('父级通过数据池替换子页 B 的 dataSource'),
    '父级按路径直接替换子页 B 节点 state.dataSource，子页 B 运行时实时重渲染',
  );

  await main.getByRole('button', { name: '子页 A 改为稳健投资' }).click();
  await waitText('最后修改=子页 A');
  check(
    (await main.getByTestId('data-pool-root-readout').innerText()).includes('客户=稳健投资') &&
      (await main.getByTestId('data-pool-child-b-readout').innerText()).includes('root.客户=稳健投资'),
    '子页 A 按路径写根节点，父页面与兄弟子页 B 实时更新',
  );

  await main.getByRole('button', { name: '子页 A 跨层写孙页备注' }).click();
  await waitText('孙页备注=子页 A 跨层写入孙页备注');
  await waitText('最后修改=子页 A 写孙页');
  check(
    (await main.getByTestId('data-pool-grandchild-readout').innerText()).includes('本页备注=子页 A 跨层写入孙页备注'),
    '子页 A 跨层直写孙页节点 values.note，孙页实时更新',
  );

  await main.getByRole('button', { name: '子页 B 风险改为 R1' }).click();
  await waitText('风险=R1');
  await waitText('最后修改=子页 B');
  check(
    (await main.getByTestId('data-pool-child-a-readout').innerText()).includes('root.风险=R1'),
    '子页 B 写根节点 values.riskLevel，父页面与子页 A 实时更新',
  );

  await main.getByLabel('孙页审批备注').fill('同意准入');
  await waitText('本页备注=同意准入');
  await main.getByRole('button', { name: '孙页确认通过' }).click();
  await waitText('审批=已通过');
  await waitText('最后修改=孙页');
  check(
    (await main.getByTestId('data-pool-grandchild-readout').innerText()).includes('本页审批=已通过') &&
      (await main.getByTestId('data-pool-root-readout').innerText()).includes('孙页备注=同意准入'),
    '孙页写自身 values 并回写 root.values.approval，父页面实时读到',
  );

  await main.getByRole('button', { name: '打开数据池弹窗' }).click();
  await waitText('嵌套弹窗（root/content[2]/left[1]/page）实时读取');
  const dataPoolModal = visibleModal();
  check(
    (await dataPoolModal.innerText()).includes('客户=稳健投资') &&
      (await dataPoolModal.innerText()).includes('风险=R1') &&
      (await main.getByTestId('data-pool-tree').innerText()).includes('root/content[2]/left[1]/page [modal]'),
    'ModalButton 打开后在数据池树注册 modal 节点，嵌套页按 UI 路径读取 root 节点',
  );
  await dataPoolModal.getByRole('button', { name: '弹窗内改为弹窗客户' }).click();
  await waitText('最后修改=嵌套弹窗');
  check(
    (await main.getByTestId('data-pool-root-readout').innerText()).includes('客户=弹窗修改客户'),
    '嵌套弹窗写 root 节点 values，父页面实时更新',
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
  check(
    !(await main.getByTestId('data-pool-tree').innerText()).includes('root/content[2]/left[1]/page [modal]'),
    '关闭弹窗后 modal 节点从数据池树注销',
  );

  await main.getByRole('button', { name: '提交数据池草稿' }).click();
  await waitText('父级动作已提交数据池草稿：弹窗修改客户');
  await waitText('状态=已提交');
  await waitText('最近动作=已提交 弹窗修改客户（R1）· 孙页备注：同意准入');
  await waitText('最后修改=父级动作');
  check(
    (await main.getByTestId('data-pool-child-a-readout').innerText()).includes('最后修改=父级动作'),
    '父级动作 ctx.dataPool 按长链读取 root + 孙页 values，并写回 root 同步所有层级',
  );
  await shot(page, 'gallery-cross-level.png');

  // ---------- polling ----------
  await openDemo('polling');
  await waitText('轮询数据：tick=1');
  const firstPolling = await main.getByTestId('polling-data').innerText();
  await page.waitForTimeout(1100);
  const secondPolling = await main.getByTestId('polling-data').innerText();
  check(firstPolling !== secondPolling, '轮询 pollingData 持续更新并驱动视图');
  check(
    /轮询运行中：是|轮询运行中：否/.test(await main.getByTestId('polling-running').innerText()),
    '轮询 pollingRunning 可订阅',
  );
  await main.getByRole('button', { name: '触发错误提示' }).click();
  await waitText('手动触发错误提示（演示页面错误条）');
  check(
    (await page.getByTestId('page-runtime-error').innerText()).includes('手动触发错误提示'),
    '页面错误条显示 state.error 并可关闭',
  );
  await shot(page, 'gallery-polling.png');
} catch (error) {
  console.error(error);
  check(false, `未捕获异常: ${error.message}`);
} finally {
  await finish('gallery');
}
