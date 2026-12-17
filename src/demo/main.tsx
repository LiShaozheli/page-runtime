import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import 'ag-grid-community/dist/styles/ag-grid.min.css';
import 'ag-grid-community/dist/styles/ag-theme-balham.min.css';
import App from './App';
import EditorApp from '../editor/EditorApp';
import './styles.css';

const params = new URLSearchParams(window.location.search);
const isEditor = params.get('mode') === 'editor' || window.location.hash === '#editor';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#0f766e',
          borderRadius: 8,
          fontFamily: '"Segoe UI","Microsoft YaHei",system-ui,sans-serif',
        },
      }}
    >
      {isEditor ? <EditorApp /> : <App />}
    </ConfigProvider>
  </React.StrictMode>,
);
