import React, { useEffect, useState } from 'react';
import type { SpikeApi, TaskProgress } from '../contracts';

declare global {
  interface Window {
    spike: SpikeApi;
  }
}

/** Minimal validation UI — NOT product UI. */
export function App() {
  const [ping, setPing] = useState('—');
  const [file, setFile] = useState('—');
  const [task, setTask] = useState<TaskProgress | null>(null);
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    if (!window.spike?.onTaskProgress) {
      setLog((prev) => [...prev, '[warn] window.spike unavailable (preload failed)']);
      return;
    }
    const off = window.spike.onTaskProgress((p) => {
      setTask(p);
      setLog((prev) => [...prev.slice(-8), `[${p.state}] ${p.progress}% ${p.message ?? ''}`]);
    });
    return off;
  }, []);

  const doPing = async () => {
    if (!window.spike?.ping) { setPing('error: API unavailable'); return; }
    const r = await window.spike.ping();
    setPing(`${r.echo} / ${r.platform}`);
  };

  const doOpen = async () => {
    if (!window.spike?.openTextFile) { setFile('error: API unavailable'); return; }
    const r = await window.spike.openTextFile();
    setFile(r.cancelled ? 'cancelled' : r.error ?? `${r.path} (${r.content?.length ?? 0} chars)`);
  };

  const doRun = async () => {
    if (!window.spike?.runMockTask) return;
    const r = await window.spike.runMockTask(3000);
    setTask(r);
  };

  const doCancel = async () => {
    if (!window.spike?.cancelMockTask) return;
    const r = await window.spike.cancelMockTask();
    setLog((prev) => [...prev, `cancel accepted=${r.accepted}`]);
  };

  return (
    <main data-ui-ready="mounted" style={{ fontFamily: 'Segoe UI, sans-serif', padding: 24, color: '#222' }}>
      <h1>JY-OS WP-01 Desktop Shell Spike</h1>
      <p style={{ color: '#666' }}>Electron 45 + Forge 8 + Vite 8 + React 19 + TS 7 + Oxlint · 技术验证原型，非产品代码</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <button onClick={doPing}>IPC Ping</button>
        <button onClick={doOpen}>Open Text File (restricted)</button>
        <button onClick={doRun}>Run Mock Task (isolated)</button>
        <button onClick={doCancel}>Cancel Task</button>
      </div>
      <p>IPC Ping: <b>{ping}</b></p>
      <p>File: <b>{file}</b></p>
      <p>Task: <b>{task ? `${task.state} ${task.progress}%` : '—'}</b></p>
      <pre style={{ background: '#f4f4f4', padding: 12, minHeight: 160, overflow: 'auto' }}>{log.join('\n')}</pre>
    </main>
  );
}
