import { Tag, Typography } from 'antd';
import { useState } from 'react';
import { APP_VERSION, PageView } from '../index';
import { demos } from './demos';

function initialDemoKey(): string {
  if (typeof window === 'undefined') return demos[0].key;
  const key = new URLSearchParams(window.location.search).get('demo');
  return demos.some((demo) => demo.key === key) ? (key as string) : demos[0].key;
}

export default function App() {
  const [activeKey, setActiveKey] = useState(initialDemoKey);
  const active = demos.find((demo) => demo.key === activeKey) ?? demos[0];
  const groups = Array.from(new Set(demos.map((demo) => demo.group)));

  const select = (key: string) => {
    setActiveKey(key);
    const url = new URL(window.location.href);
    url.searchParams.set('demo', key);
    window.history.replaceState(null, '', url.toString());
  };

  return (
    <div className="demo-shell">
      <div className="demo-top">
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            PageRuntime {APP_VERSION} · Demo Gallery
          </Typography.Title>
          <Typography.Text type="secondary">
            每个模块一个独立演示页：点击左侧导航切换，所有数据由页面级运行时与 mock transport 驱动。
          </Typography.Text>
        </div>
        <div className="demo-top-actions">
          <Tag color="blue">React 19 · antd 6 · ag-grid 37 · Zustand 5</Tag>
          <a
            className="demo-editor-link"
            href={`?demo=${encodeURIComponent(active.key)}&mode=editor`}
          >
            打开配置编辑器 →
          </a>
        </div>
      </div>
      <div className="demo-gallery">
        <aside className="demo-sidebar" aria-label="Demo 导航">
          {groups.map((group) => (
            <div key={group} className="demo-nav-group">
              <div className="demo-nav-group-title">{group}</div>
              {demos
                .filter((demo) => demo.group === group)
                .map((demo) => (
                  <button
                    key={demo.key}
                    type="button"
                    data-testid={`demo-nav-${demo.key}`}
                    className={`demo-nav-item${demo.key === active.key ? ' active' : ''}`}
                    onClick={() => select(demo.key)}
                  >
                    {demo.label}
                  </button>
                ))}
            </div>
          ))}
        </aside>
        <main className="demo-main" data-testid="demo-main">
          <div className="demo-demo-head">
            <Typography.Title level={5} style={{ margin: 0 }}>
              {active.label}
            </Typography.Title>
            <Typography.Paragraph type="secondary" style={{ margin: '4px 0 0' }}>
              {active.description}
            </Typography.Paragraph>
          </div>
          <PageView
            key={active.key}
            title={['PageRuntime Demo', active.label]}
            page={active.page}
            initialValues={active.initialValues}
          />
        </main>
      </div>
    </div>
  );
}
