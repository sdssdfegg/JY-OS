import React from 'react';
import { createRoot } from 'react-dom/client';
import type { DesktopApi, PingResult } from '../shared/contracts';

declare global {
  interface Window {
    jyosDesktop: DesktopApi;
  }
}

const api = window.jyosDesktop;

function App() {
  const [ping, setPing] = React.useState<PingResult | null>(null);
  const [busy, setBusy] = React.useState(false);

  const doPing = React.useCallback(async () => {
    if (!api?.ping) return;
    setBusy(true);
    try {
      const r = await api.ping();
      setPing(r);
      console.log('[APP00] PING_RESULT ' + JSON.stringify(r));
    } catch (e) {
      setPing({ ok: false, echo: 'error', platform: '' });
      console.log('[APP00] PING_ERROR ' + String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  // Auto-ping once on mount so packaged builds can prove a real IPC roundtrip via stdout.
  React.useEffect(() => { void doPing(); }, [doPing]);

  return (
    <main data-app00-ready="mounted" data-ping-result={ping?.ok ? 'ok' : ping ? 'fail' : 'pending'} style={{
      fontFamily: 'Segoe UI, Microsoft YaHei UI, sans-serif',
      padding: 40,
      color: '#1b1f27',
      background: '#f6f7f9',
      minHeight: '100vh',
      boxSizing: 'border-box'
    }}>
      <div style={{ maxWidth: 560, margin: '0 auto' }}>
        <p style={{ fontSize: 12, letterSpacing: 2, color: '#5f6775', margin: 0 }}>JY-OS</p>
        <h1 style={{ fontSize: 24, margin: '8px 0 4px' }}>正式应用骨架</h1>
        <p style={{ color: '#5f6775', fontSize: 14, margin: '0 0 28px' }}>APP-00 技术骨架验证页 — 非工作台，无业务功能</p>
        <section style={{ background: '#fff', border: '1px solid #d8dce3', borderRadius: 8, padding: 20 }}>
          <h2 style={{ fontSize: 14, margin: '0 0 12px' }}>IPC 健康检查</h2>
          <button onClick={doPing} disabled={busy || !api?.ping} style={{
            padding: '8px 16px', borderRadius: 6, border: '1px solid #4f5bd5',
            background: '#4f5bd5', color: '#fff', cursor: busy ? 'default' : 'pointer', fontSize: 14
          }}>{busy ? 'Ping…' : '发送 Ping'}</button>
          <p data-testid="ping-result" style={{ fontSize: 13, marginTop: 16 }}>
            结果：{ping ? (ping.ok ? `成功 · ${ping.echo} · ${ping.platform}` : `失败 · ${ping.echo}`) : '等待中…'}
          </p>
        </section>
        <p style={{ fontSize: 12, color: '#5f6775', marginTop: 24 }}>
          本页仅验证 Electron 启动、Renderer 挂载与最小白名单 Ping IPC。工作台与业务功能尚未接入。
        </p>
      </div>
    </main>
  );
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<App />);
  console.log('[APP00] RENDERER_MOUNTED');
}
