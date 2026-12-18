import { App, message as staticMessage } from 'antd';
import type { MessageInstance } from 'antd/es/message/interface';

/**
 * Prefer the antd <App> message instance so notifications follow the host's
 * theme/locale/context. Falls back to static message outside an App provider.
 */
export function useFeedback(): MessageInstance {
  const app = App.useApp();
  const candidate = app?.message as Partial<MessageInstance> | undefined;
  if (
    candidate &&
    typeof candidate.error === 'function' &&
    typeof candidate.success === 'function' &&
    typeof candidate.info === 'function'
  ) {
    return candidate as MessageInstance;
  }
  return staticMessage;
}
