import { App as AntdApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'antd/dist/reset.css';
import { createRoot } from 'react-dom/client';
import { setRequestTransport } from '../runtime/request';
import App from './App';
import { demos } from './demos';
import { EditorApp } from '../editor/EditorApp';
import { mockTransport } from './mock';
import './styles.css';

setRequestTransport(mockTransport);

const params = new URLSearchParams(window.location.search);
const isEditor = params.get('mode') === 'editor' || window.location.hash === '#editor';
const activeDemo = demos.find((demo) => demo.key === params.get('demo'));

createRoot(document.getElementById('root') as HTMLElement).render(
  <ConfigProvider locale={zhCN}>
    <AntdApp>
      {isEditor ? (
        <EditorApp
          key={activeDemo?.key ?? 'sample'}
          initialConfig={activeDemo?.page}
          initialValues={activeDemo?.initialValues}
          previewTransport={activeDemo ? mockTransport : undefined}
          demoKey={activeDemo?.key}
          demoLabel={activeDemo?.label}
        />
      ) : (
        <App />
      )}
    </AntdApp>
  </ConfigProvider>,
);
