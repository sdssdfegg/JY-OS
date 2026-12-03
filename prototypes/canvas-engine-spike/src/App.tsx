import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import { XyflowEngine } from './engines/XyflowEngine';
import { PixiEngine } from './engines/PixiEngine';
import { HybridEngine } from './engines/HybridEngine';
import { createFixture, type CanvasDocument, type NodeKind, type SceneKind } from './domain/model';
import { exportDocument, readActiveDocument, snapshotKey, useCanvasStore, useFrameMetrics } from './domain/store';

type Engine = 'xyflow' | 'pixi' | 'hybrid';
const engines: { id: Engine; name: string; note: string }[] = [
  { id: 'xyflow', name: '@xyflow/react', note: 'React Flow 节点、端口与 DOM 编辑' },
  { id: 'pixi', name: 'PixiJS', note: 'WebGL 节点、纹理与空间交互' },
  { id: 'hybrid', name: 'DOM + PixiJS', note: 'Pixi 背景/关系 + DOM 节点交互' },
];
const kinds: { id: NodeKind; label: string }[] = [
  { id: 'text', label: '文本' }, { id: 'image', label: '图片' }, { id: 'reference', label: '参考' },
  { id: 'modelTask', label: 'Mock 任务' }, { id: 'output', label: '输出' }, { id: 'group', label: '分组' },
];
declare global {
  interface Window { __canvasSpike?: { getDocument: () => CanvasDocument; getSelection: () => string[]; getPerformanceSamples: () => { frameIntervalsMs: number[]; interactionNextFrameMs: number[]; frameSequence: number; interactionSequence: number } }; }
}

export default function App() {
  const [startupDocument] = useState(() => readActiveDocument());
  const [engine, setEngine] = useState<Engine>('xyflow');
  const [count, setCount] = useState(startupDocument?.nodes.length ?? 100);
  const [scene, setScene] = useState<SceneKind>(startupDocument?.scene ?? 'mixed');
  const [renderedObjects, setRenderedObjects] = useState(0);
  const [renderer, setRenderer] = useState('初始化中');
  const [notice, setNotice] = useState('节点可以独立存在；连线只是可选关系，不会自动执行');
  const initial = useMemo(() => {
    if (startupDocument && startupDocument.nodes.length === count && startupDocument.scene === scene) return startupDocument;
    return createFixture(count, scene, 20261130);
  }, [count, scene, startupDocument]);
  const store = useCanvasStore(initial);
  const metrics = useFrameMetrics(engine + ':' + count + ':' + scene);
  const stats = useMemo(() => store.document.nodes.reduce<Record<string, number>>((acc, node) => { acc[node.kind] = (acc[node.kind] ?? 0) + 1; return acc; }, {}), [store.document.nodes]);
  const onReady = useCallback((info: { renderedObjects: number; renderer: string }) => { setRenderedObjects(info.renderedObjects); setRenderer(info.renderer); }, []);
  const editText = useCallback((id: string, text: string) => store.editText(id, text), [store.editText]);
  const runTask = useCallback((id: string) => {
    const node = store.document.nodes.find((item) => item.id === id);
    if (!node?.taskStatus) return;
    store.runTask(id); setNotice('Mock Task：' + node.taskStatus + ' → 本地状态推进；未调用 Provider');
  }, [store.document.nodes, store.runTask]);
  const connect = useCallback((source: string, target: string) => {
    try { store.connect(source, target); setNotice('关系已创建：' + source + ' → ' + target + '（不执行工作流）'); }
    catch (error) { setNotice(error instanceof Error ? error.message : '连接失败'); }
  }, [store.connect]);
  const selectNodes = useCallback((nodeIds: string[]) => {
    const unique = [...new Set(nodeIds)];
    store.setSelection((current) => current.edgeId === null && current.nodeIds.length === unique.length && current.nodeIds.every((id, index) => id === unique[index])
      ? current
      : { nodeIds: unique, edgeId: null });
  }, [store.setSelection]);
  const selectEdge = useCallback((edgeId: string | null) => {
    store.setSelection((current) => current.edgeId === edgeId && current.nodeIds.length === 0
      ? current
      : { nodeIds: [], edgeId });
  }, [store.setSelection]);
  const engineProps = {
    document: store.document, selection: store.selection, viewport: store.document.viewport,
    onSelect: selectNodes,
    onSelectEdge: selectEdge,
    onBeginGesture: store.beginGesture, onEndGesture: store.endGesture, onEditStart: store.beginGesture, onEditEnd: store.endGesture,
    onMoveNodes: store.moveNodes, onResizeNode: store.resizeNode, onViewportChange: store.setViewport,
    onConnect: connect, onDeleteEdge: store.deleteEdge, onDeleteNodes: store.deleteNodes,
    onEditText: editText, onTask: runTask, onReady,
  };
  const reloadFixture = () => {
    // Persist=false: a fixture reload must not overwrite the user's saved snapshot,
    // otherwise "restore snapshot" could no longer recover the imported document.
    store.replace(createFixture(count, scene, 20261130), false);
    setNotice('已按固定 seed 重载 Fixture');
  };
  const restoreSnapshot = () => {
    try {
      const raw = localStorage.getItem(snapshotKey(store.document.id));
      if (!raw) { setNotice('当前 Fixture 尚无已保存快照'); return; }
      const saved = JSON.parse(raw) as CanvasDocument;
      if (saved.schemaVersion !== 1 || !Array.isArray(saved.nodes) || !Array.isArray(saved.edges) || !saved.viewport) throw new Error('快照结构不正确');
      store.replace(saved); setNotice('已从 localStorage 恢复：' + saved.nodes.length + ' 节点 / ' + saved.edges.length + ' 连线');
    } catch (error) { setNotice(error instanceof Error ? '恢复失败：' + error.message : '恢复失败'); }
  };
  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const value = JSON.parse(await file.text()) as CanvasDocument;
      if (value.schemaVersion !== 1 || !Array.isArray(value.nodes) || !Array.isArray(value.edges) || !value.viewport) throw new Error('JSON 不是兼容的 CanvasDocument');
      store.replace(value); setNotice('已导入文档：' + value.nodes.length + ' 个节点');
    } catch (error) { setNotice(error instanceof Error ? error.message : '导入失败'); }
    event.target.value = '';
  };
  const fitView = () => {
    const nodes = store.document.nodes;
    if (!nodes.length) return;
    const left = Math.min(...nodes.map((node) => node.x)), top = Math.min(...nodes.map((node) => node.y));
    const right = Math.max(...nodes.map((node) => node.x + node.width)), bottom = Math.max(...nodes.map((node) => node.y + node.height));
    const rect = document.querySelector('.engine-surface')?.getBoundingClientRect(), width = rect?.width ?? 1000, height = rect?.height ?? 700;
    const zoom = Math.max(.15, Math.min(1.3, Math.min((width - 90) / Math.max(1, right - left), (height - 90) / Math.max(1, bottom - top))));
    store.setViewport({ x: (width - (right - left) * zoom) / 2 - left * zoom, y: (height - (bottom - top) * zoom) / 2 - top * zoom, zoom });
  };
  const zoomViewport = (factor: number) => store.setViewport({ ...store.document.viewport, zoom: store.document.viewport.zoom * factor });
  const moveViewport = (dx: number, dy: number) => store.setViewport({ ...store.document.viewport, x: store.document.viewport.x + dx, y: store.document.viewport.y + dy });

  useEffect(() => {
    window.__canvasSpike = { getDocument: () => store.document, getSelection: () => store.selection.nodeIds, getPerformanceSamples: metrics.getSamples };
    return () => { delete window.__canvasSpike; };
  }, [store.document, store.selection, metrics.getSamples]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); if (event.shiftKey) store.redo(); else store.undo(); }
      else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') { event.preventDefault(); store.redo(); }
      else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault(); if (store.selection.edgeId) store.deleteEdge(store.selection.edgeId); else store.deleteSelected();
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [store.undo, store.redo, store.selection.edgeId, store.deleteEdge, store.deleteSelected]);

  return <main className="app-shell" data-testid="canvas-app">
    <header className="topbar">
      <div className="brand"><div className="brand-mark">JY</div><div><strong>画布引擎技术验证</strong><small>自由创作 × 可选节点关系</small></div></div>
      <div className="top-meta"><span className="live-dot" /> 离线 Fixture <span className="divider-v" /> Mock Provider</div>
      <label className="quiet-button import-button">导入 JSON<input type="file" accept="application/json,.json" onChange={importJson} /></label>
      <button className="quiet-button" data-testid="export-json" onClick={() => exportDocument(store.document)}>导出 JSON</button>
    </header>
    <section className="toolbar">
      <div className="tool-group"><span className="tool-label">渲染路线</span>{engines.map((item) => <button key={item.id} data-testid={'engine-' + item.id} className={'engine-tab ' + (engine === item.id ? 'active' : '')} onClick={() => setEngine(item.id)}>{item.name}</button>)}</div>
      <div className="tool-group"><span className="tool-label">数据规模</span>{[100, 500, 1000].map((value) => <button key={value} data-testid={'size-' + value} className={'chip ' + (count === value ? 'active' : '')} onClick={() => setCount(value)}>{value}</button>)}</div>
      <div className="tool-group"><span className="tool-label">场景</span><select data-testid="scene-select" value={scene} onChange={(event) => setScene(event.target.value as SceneKind)}><option value="free">自由创作</option><option value="relationship">关系表达</option><option value="media-dense">媒体密集</option><option value="mixed">混合场景</option></select></div>
      <button className="quiet-button" data-testid="reload-fixture" onClick={reloadFixture}>重载 Fixture</button>
      <button className="quiet-button" data-testid="restore-snapshot" onClick={restoreSnapshot}>恢复本地快照</button>
    </section>
    <section className="workspace">
      <aside className="left-panel">
        <div className="panel-heading"><span>添加内容</span><small>自由放置</small></div>
        {kinds.map((kind) => <button className="add-node" data-testid={'add-' + kind.id} key={kind.id} onClick={() => store.addNode(kind.id)}><span className={'kind-icon kind-' + kind.id}>{kind.id === 'text' ? 'T' : kind.id === 'image' ? '▧' : kind.id === 'reference' ? '⌁' : kind.id === 'modelTask' ? '✳' : kind.id === 'output' ? '↗' : '▦'}</span>{kind.label}<span>＋</span></button>)}
        <div className="panel-separator" />
        <div className="panel-heading"><span>视口操作</span><small>{Math.round(store.document.viewport.zoom * 100)}%</small></div>
        <div className="viewport-controls"><button onClick={() => zoomViewport(1.12)}>＋</button><button onClick={() => zoomViewport(.89)}>−</button><button data-testid="fit-view" onClick={fitView}>适配视图</button></div>
        <div className="viewport-controls"><button onClick={() => moveViewport(90, 0)}>←</button><button onClick={() => moveViewport(-90, 0)}>→</button><button onClick={() => moveViewport(0, 90)}>↑</button><button onClick={() => moveViewport(0, -90)}>↓</button></div>
        <div className="panel-separator" />
        <div className="panel-heading"><span>编辑历史</span><small>语义操作</small></div>
        <div className="viewport-controls"><button data-testid="undo" disabled={!store.canUndo} onClick={store.undo}>撤销</button><button data-testid="redo" disabled={!store.canRedo} onClick={store.redo}>重做</button></div>
        <button className="danger-button" data-testid="delete-selected" disabled={!store.selection.nodeIds.length} onClick={store.deleteSelected}>删除所选节点</button>
        <div className="panel-separator" />
        <div className="panel-heading"><span>关系说明</span><small>可选增强</small></div>
        <p className="panel-note">通过节点输出端口 → 输入端口建立关系。连线不执行工作流。无连接节点仍可以独立编辑、移动和保存。</p>
        <div className="panel-heading"><span>已有关系</span><small>{store.document.edges.length}</small></div>
        <div className="edge-list">{store.document.edges.slice(-6).map((edge) => <button type="button" key={edge.id} data-testid={'select-edge-' + edge.id} className={store.selection.edgeId === edge.id ? 'edge-item active' : 'edge-item'} onClick={() => store.setSelection({ nodeIds: [], edgeId: edge.id })}>{edge.source} → {edge.target}</button>)}</div>
        <button className="danger-button" data-testid="delete-selected-edge" disabled={!store.selection.edgeId} onClick={() => store.selection.edgeId && store.deleteEdge(store.selection.edgeId)}>删除所选关系</button>
        <p className="panel-note">快捷键：Delete 删除所选，Ctrl+Z 撤销，Ctrl+Y 重做；空白区域拖动框选，空格/中键拖动画布。</p>
      </aside>
      <section className="canvas-column">
        <div className="canvas-caption"><div><strong>{store.document.title}</strong><span>{engines.find((item) => item.id === engine)?.note}</span></div><span className="canvas-counter" data-testid="canvas-count">{store.document.nodes.length} 节点 · {store.document.edges.length} 连线 · 已选 {store.selection.nodeIds.length}</span></div>
        {engine === 'xyflow' ? <XyflowEngine {...engineProps} /> : engine === 'pixi' ? <PixiEngine {...engineProps} /> : <HybridEngine {...engineProps} />}
        <div className="canvas-footer"><span data-testid="status-notice">{notice}</span><span data-testid="fixture-hash">seed {store.document.seed} · SHA {store.hash}</span></div>
      </section>
      <aside className="right-panel">
        <div className="panel-heading"><span>验证观测</span><small>低频刷新</small></div>
        <div className="metric-grid"><div><small>节点数</small><strong>{store.document.nodes.length}</strong></div><div><small>连线数</small><strong>{store.document.edges.length}</strong></div><div><small>渲染对象</small><strong>{renderedObjects}</strong></div><div><small>长帧数</small><strong>{metrics.longFrames}</strong></div></div>
        <div className="metric-row"><span>Frame P50</span><strong data-testid="metric-frame-p50">{metrics.frameP50.toFixed(2)}</strong><span>ms</span></div>
        <div className="metric-row"><span>Frame P95</span><strong data-testid="metric-frame-p95">{metrics.frameP95.toFixed(2)}</strong><span>ms</span></div>
        <div className="metric-row"><span>交互下一帧 P95</span><strong data-testid="metric-interaction-p95">{metrics.interactionP95.toFixed(2)}</strong><span>ms</span></div>
        <div className="metric-row"><span>帧样本</span><strong data-testid="metric-frame-samples">{metrics.sampleCount}</strong></div>
        <div className="metric-row"><span>渲染器</span><strong>{renderer}</strong></div>
        <div className="metric-row"><span>文档摘要</span><strong>{store.hash}</strong></div>
        <div className="panel-separator" />
        <div className="panel-heading"><span>节点精确配额</span><small>Fixture</small></div>
        {kinds.map((kind) => <div className="distribution-row" key={kind.id}><span>{kind.label}</span><strong data-testid={'count-' + kind.id}>{stats[kind.id] ?? 0}</strong><div><i style={{ width: ((stats[kind.id] ?? 0) / count * 100) + '%' }} /></div></div>)}
        <p className="panel-note">本地自动保存：300ms 防抖；按文档 ID 从 localStorage 恢复。图片使用仓库内合成 SVG，Mock Task 不访问网络服务。</p>
      </aside>
    </section>
  </main>;
}
