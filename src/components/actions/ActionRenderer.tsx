import type { ComponentType } from 'react';
import { BatchHandling } from './BatchHandling';
import { DownloadExcel } from './DownloadExcel';
import { DropdownButton } from './DropdownButton';
import { EffectButton } from './EffectButton';
import { ModalButton } from './ModalButton';
import { ModalForm } from './ModalForm';
import { UploadButton } from './UploadButton';
import type { ActionConfig, ActionType } from './types';

type ActionComponentMap = {
  [K in ActionType]: ComponentType<Extract<ActionConfig, { type: K }>>;
};

/**
 * 唯一动作注册表：工具栏与表格行内都通过 ActionRenderer 渲染。
 * 新增动作必须在 ActionConfig、组件实现和这里同时补齐，否则 satisfies 在编译期报错。
 */
export const actionRegistry = {
  EffectButton,
  ModalButton,
  ModalForm,
  DownloadExcel,
  DropdownButton,
  UploadButton,
  BatchHandling,
} satisfies ActionComponentMap;

export function ActionRenderer({ action }: { action: ActionConfig }) {
  // 工具栏与行内动作共用入口，差别只在 ActionScope 提供的 record / tableKey。
  const Component = actionRegistry[action.type] as ComponentType<ActionConfig>;
  if (!Component) {
    throw new Error(`Unknown action type: ${(action as { type?: string })?.type}`);
  }
  return <Component {...action} />;
}
