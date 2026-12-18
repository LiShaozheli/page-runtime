import type { ButtonProps } from 'antd';
import type { ReactNode } from 'react';
import type { PageConfig, FormFieldConfig } from '../../runtime/pageConfig';
import type {
  ActionRequest,
  ActionRequestContext,
  RequestResult,
} from '../../runtime/types';

/** Context helper with typed arg / record while keeping the shared contract. */
export type TypedActionContext<
  TArg = unknown,
  TRecord = Record<string, unknown>,
> = ActionRequestContext & {
  arg?: TArg;
  record?: TRecord;
};

export type TypedActionRequest<TArg = unknown, TData = unknown> = (
  ctx: TypedActionContext<TArg>,
) => Promise<RequestResult<TData> | TData>;

/** Keep a concrete action config type (including request/result generics). */
export function defineAction<T extends ActionConfig>(config: T): T {
  return config;
}

/** Define a function request with typed arg; runtime still passes full context. */
export function defineRequest<TArg = unknown, TData = unknown>(
  request: TypedActionRequest<TArg, TData>,
): ActionRequest<TData> {
  return request as unknown as ActionRequest<TData>;
}

export type ActionSuccessResult<T = unknown> = Extract<
  RequestResult<T>,
  { ok: true }
>;

export type ActionSuccessHandler<T = unknown> = {
  bivarianceHack(
    result: ActionSuccessResult<T>,
    ctx: ActionRequestContext,
  ): void | Promise<void>;
}['bivarianceHack'];

export type ActionBehavior<T = unknown> = {
  /** Refresh the page request after a successful action. Default: false. */
  refreshOnSuccess?: boolean;
  /** Called only after a successful request. */
  onSuccess?: ActionSuccessHandler<T>;
};

export type EffectButtonConfig<T = unknown> = ActionBehavior<T> & {
  type: 'EffectButton';
  text?: ReactNode;
  request: ActionRequest<T>;
  buttonType?: ButtonProps['type'];
  confirmText?: ReactNode;
  disabled?: boolean;
};

export type ModalFormConfig<T = unknown> = ActionBehavior<T> & {
  type: 'ModalForm';
  text?: ReactNode;
  title?: string;
  buttonType?: ButtonProps['type'];
  columns: FormFieldConfig[];
  request: ActionRequest<T>;
  initialValues?: Record<string, unknown>;
  width?: number;
};

export type ModalButtonConfig = ActionBehavior & {
  type: 'ModalButton';
  text: ReactNode;
  page: PageConfig | PageConfig[];
  shellType?: 'modal' | 'drawer';
  title?: ReactNode;
  buttonType?: ButtonProps['type'];
  request?: ActionRequest;
  width?: number;
  drawerWidth?: number;
};

export type DownloadExcelConfig = ActionBehavior & {
  type: 'DownloadExcel';
  text?: ReactNode;
  request: ActionRequest;
  buttonType?: ButtonProps['type'];
  fileName?: string | ((ctx: ActionRequestContext) => string);
};

export type DropdownItemConfig<T = unknown> = ActionBehavior<T> & {
  key: string;
  label: ReactNode;
  request: ActionRequest<T>;
  /** Override the primary request arg; defaults to record ?? dataSource. */
  arg?: unknown | ((ctx: ActionRequestContext) => unknown);
  /** Download the response as a file, or simply run the request. */
  action?: 'command' | 'download';
  fileName?: string | ((ctx: ActionRequestContext) => string);
};

export type DropdownButtonConfig = {
  type: 'DropdownButton';
  text: ReactNode;
  buttonType?: ButtonProps['type'];
  items: DropdownItemConfig[];
};

export type UploadButtonConfig = ActionBehavior & {
  type: 'UploadButton';
  text?: ReactNode;
  title?: string;
  buttonType?: ButtonProps['type'];
  accept?: string[];
  multiple?: boolean;
  /** Reject files larger than this size (MB). */
  maxSizeMB?: number;
  /** Optional template download links shown inside the upload modal. */
  templates?: {
    text: string;
    request: ActionRequest;
    fileName?: string;
  }[];
  uploadRequest: ActionRequest;
};

export type BatchHandlingConfig = ActionBehavior & {
  type: 'BatchHandling';
  text?: ReactNode;
  title?: string;
  request: ActionRequest;
  buttonType?: ButtonProps['type'];
};

export type ActionConfig =
  | EffectButtonConfig
  | ModalFormConfig
  | ModalButtonConfig
  | DownloadExcelConfig
  | DropdownButtonConfig
  | UploadButtonConfig
  | BatchHandlingConfig;

export type ActionType = ActionConfig['type'];
