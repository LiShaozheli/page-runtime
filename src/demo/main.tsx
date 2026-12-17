import { App as AntdApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'antd/dist/reset.css';
import { createRoot } from 'react-dom/client';
import { setRequestTransport } from '../runtime/request';
import App from './App';
import { EditorApp } from '../editor/EditorApp';
import { mockTransport } from './mock';
import './styles.css';

setRequestTransport(mockTransport);

const isEditor =
  new URLSearchParams(window.location.search).get('mode') === 'editor' ||
  window.location.hash === '#editor';

createRoot(document.getElementById('root') as HTMLElement).render(
  <ConfigProvider locale={zhCN}>
    <AntdApp>
      {isEditor ? <EditorApp /> : <App />}
    </AntdApp>
  </ConfigProvider>,
);
