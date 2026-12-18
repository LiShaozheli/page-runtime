import type { ButtonProps, ModalProps } from 'antd';
import type { CSSProperties, ReactNode } from 'react';
import type {
  FormColumnConfig,
  ModalValuesChangeHandler,
  PageConfig,
} from '../../runtime/pageConfig';
import type {
  ActionRequest,
  ActionRequestContext,
  RequestResult,
} from '../../runtime/types';

/**
 * 动作配置类型：每个动作共享 0.3 的 refreshOnSuccess / onSuccess 行为，
 * 同时保留旧版 ProForm 回调、表格编辑、批量进度、上传确认等能力所需字段。
 */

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
  /** Old EffectButton prop: show Popconfirm. */
  confirm?: boolean;
  confirmText?: ReactNode;
  danger?: boolean;
  buttonProps?: Omit<ButtonProps, 'onClick' | 'type' | 'loading'>;
  disabled?: boolean | ((ctx: ActionRequestContext) => boolean);
};

export type ModalFormConfig<T = unknown> = ActionBehavior<T> & {
  type: 'ModalForm';
  text?: ReactNode;
  title?: string;
  /** Old ProForm prop alias for `title`. */
  modalTitle?: ReactNode;
  buttonType?: ButtonProps['type'];
  /** Simplified fields or full ProForm schema columns. */
  columns: FormColumnConfig[];
  request: ActionRequest<T>;
  initialValues?: Record<string, unknown>;
  /** Old ModalForm prop: compute initial values asynchronously before opening. */
  setInitialValues?: (
    values: Record<string, unknown> | undefined,
    ctx: ActionRequestContext,
  ) => unknown | Promise<unknown>;
  /** ProForm onValuesChange with formRef + datas (requestList data). */
  onValuesChange?: ModalValuesChangeHandler;
  /** Legacy override for valueEnum(datas); defaults to ctx.listData. */
  datas?: unknown[];
  /** Extra modal props (destroyOnHidden / mask etc.). */
  modalProps?: Omit<ModalProps, 'title' | 'open'>;
  buttonProps?: Omit<ButtonProps, 'type' | 'loading' | 'disabled'>;
  disabled?: boolean | ((ctx: ActionRequestContext) => boolean);
  /** Extra BetaSchemaForm props. */
  formProps?: Record<string, unknown>;
  /** Legacy post-success callback (in addition to onSuccess/refreshOnSuccess). */
  onFinish?: () => void | Promise<void>;
  width?: number;
};

export type ModalButtonConfig = ActionBehavior & {
  type: 'ModalButton';
  text: ReactNode;
  page: PageConfig | PageConfig[];
  shellType?: 'modal' | 'drawer';
  title?: ReactNode;
  /** Old prop alias for title. */
  modalTitle?: ReactNode;
  buttonType?: ButtonProps['type'];
  request?: ActionRequest;
  width?: number;
  drawerWidth?: number;
  buttonProps?: Omit<ButtonProps, 'onClick' | 'type' | 'loading'>;
  modalProps?: Record<string, unknown>;
  pageStyle?: CSSProperties;
  tabProps?: Record<string, unknown>;
  /** Explicit nested data source; defaults to ctx.record ?? ctx.dataSource. */
  dataSource?: unknown;
  /** Before opening: return false / { open:false } to cancel, or { open:true, data } to override data. */
  beforeOpen?: (
    ctx: ActionRequestContext,
  ) =>
    | boolean
    | { open: boolean; data?: unknown }
    | void
    | Promise<boolean | { open: boolean; data?: unknown } | void>;
  /** Legacy success/close hook. */
  onFinish?: () => void | Promise<void>;
};

export type DownloadExcelConfig = ActionBehavior & {
  type: 'DownloadExcel';
  text?: ReactNode;
  request: ActionRequest;
  buttonType?: ButtonProps['type'];
  fileName?: string | ((ctx: ActionRequestContext) => string);
  /** ProForm schema columns; when non-empty a modal form is shown before download. */
  columns?: FormColumnConfig[];
  /** Old prop: use modal form mode even with columns provided via formProps. */
  mode?: 'button' | 'ModalForm';
  formProps?: Record<string, unknown>;
  modalTitle?: ReactNode;
  modalProps?: Omit<ModalProps, 'title' | 'open'>;
  buttonProps?: Omit<ButtonProps, 'type' | 'loading' | 'disabled'>;
  disabled?: boolean | ((ctx: ActionRequestContext) => boolean);
  /** Return transformed arg, or false/null/undefined to cancel the download. */
  beforeDownload?: (
    ctx: ActionRequestContext,
    currentArg: unknown,
  ) =>
    | unknown
    | false
    | null
    | undefined
    | Promise<unknown | false | null | undefined>;
  /** Custom parser for raw Content-Disposition when no explicit fileName is given. */
  getFilename?: (contentDisposition: string) => string;
  preview?: boolean;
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
  /** ProForm schema columns shown inside the upload modal before choosing a file. */
  schemaForm?: {
    columns: FormColumnConfig[];
    labelCol?: Record<string, unknown>;
    wrapperCol?: Record<string, unknown>;
    value?: Record<string, unknown>;
    processingParams?: (params: Record<string, unknown>) => Record<string, unknown> | void;
    [key: string]: unknown;
  };
  /** Old alias for template items with fileName (button label uses fileName). */
  templateList?: {
    fileName: string;
    request: ActionRequest;
    getFilename?: (contentDisposition: string) => string;
  }[];
  /** Old prop: show template/help links; templates are always shown now. */
  showInfoBox?: boolean;
  /** Confirm before upload (old feature). */
  confirmBeforeUpload?: boolean;
  confirmTitle?: ReactNode;
  /** Old feature: async secondary confirmation request; data may be { data: ReactNode, disabled?: boolean }. */
  confirmRequest?: ActionRequest;
  confirmRequestTitle?: ReactNode;
  confirmWidth?: number;
  /** Old feature: poll a task after uploadRequest succeeds and show progress in the modal. */
  polling?: {
    request: ActionRequest;
    intervalMs?: number;
    onData?: (data: unknown, ctx: ActionRequestContext) => void;
  };
  /** Old aliases for accept/limit. */
  mimeTypes?: string[];
  maxCount?: number;
  uploadTitle?: ReactNode;
  modalTitle?: ReactNode;
  modalWidth?: number | string;
  trigger?: boolean;
  buttonProps?: ButtonProps;
  modalProps?: Record<string, unknown>;
  /** Old arbitrary upload function; receives the full new runtime context in arg? */
  uploadRequest: ActionRequest;
};

export type BatchHandlingConfig = ActionBehavior & {
  type: 'BatchHandling';
  text?: ReactNode;
  title?: string;
  modalTitle?: string;
  request: ActionRequest;
  buttonType?: ButtonProps['type'];
  /** Question shown in the initial confirm modal (string or render function). */
  questionsTitle?: ReactNode | ((rows: unknown[]) => ReactNode);
  /** Optional pre-check request; when its data is a non-empty array, show warnings before proceeding. */
  validate?: ActionRequest;
  /** Optional progress polling after the start request succeeds. */
  polling?: {
    request: ActionRequest;
    intervalMs?: number;
    onData?: (data: unknown, ctx: ActionRequestContext) => void;
  };
  onFinish?: () => void | Promise<void>;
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
