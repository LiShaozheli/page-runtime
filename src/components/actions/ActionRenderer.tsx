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
 * The single action registry. Toolbar rows and table cells both render through
 * ActionRenderer, so a new action only needs a component + one entry here.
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
  const Component = actionRegistry[action.type] as ComponentType<ActionConfig>;
  if (!Component) {
    throw new Error(`Unknown action type: ${(action as { type?: string })?.type}`);
  }
  return <Component {...action} />;
}
