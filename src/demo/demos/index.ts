import type { DemoDefinition } from '../types';
import { fullDemo } from './full';
import { ledgerPage } from './ledger';
import { formsDemo } from './forms';
import { tableDemos } from './tables';
import { layoutDemos } from './layout';
import { effectButtonDemo } from './actions/effectButton';
import { modalButtonDemo } from './actions/modalButton';
import { modalFormDemo } from './actions/modalForm';
import { downloadDemo } from './actions/download';
import { uploadDemo } from './actions/upload';
import { batchDemo } from './actions/batch';
import { pollingDemo } from './actions/polling';
import { linkageDemo } from './linkage';
import { crossLevelDemo } from './crossLevel';

/** Demo Gallery 模块注册表：按左侧导航分组顺序排列，新增模块演示时在这里登记。 */
export const demos: DemoDefinition[] = [
  fullDemo,
  {
    key: 'ledger',
    group: '综合',
    label: '综合台账',
    description:
      '把查询表单、分页表格、工具栏动作、行内动作、ModalForm、ModalButton、下载、批量归档和嵌套页面串成一个完整的台账页面。',
    page: ledgerPage,
  },
  formsDemo,
  linkageDemo,
  crossLevelDemo,
  ...tableDemos,
  ...layoutDemos,
  effectButtonDemo,
  modalButtonDemo,
  modalFormDemo,
  downloadDemo,
  uploadDemo,
  batchDemo,
  pollingDemo,
];
