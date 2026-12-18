import { Button } from 'antd';
import type { FC } from 'react';
import { useState } from 'react';
import { useActionContext } from '../../runtime/store';
import { actionErrorText, downloadBlob, runAction } from './shared';
import { useFeedback } from '../feedback';
import type { DownloadExcelConfig } from './types';

export const DownloadExcel: FC<DownloadExcelConfig> = ({
  text = '导出',
  request,
  buttonType = 'link',
  fileName,
  refreshOnSuccess = false,
  onSuccess,
}) => {
  const ctx = useActionContext();
  const message = useFeedback();
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    const result = await runAction(request, ctx, ctx.dataSource, {
      refreshOnSuccess,
      onSuccess,
    });
    setLoading(false);
    if (!result.ok) {
      message.error(actionErrorText(result));
      return;
    }
    const saved = downloadBlob(result.data, fileName, ctx);
    if (!saved) message.error('导出结果不是文件数据');
  };

  return (
    <Button type={buttonType} loading={loading} onClick={run}>
      {text}
    </Button>
  );
};
