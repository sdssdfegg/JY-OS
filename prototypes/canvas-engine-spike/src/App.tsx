import { useCallback, useEffect, useMemo, useState } from 'react';
import { XyflowEngine } from './engines/XyflowEngine';
import { PixiEngine } from './engines/PixiEngine';
import { HybridEngine } from './engines/HybridEngine';
import { createFixture, type CanvasDocument, type NodeKind, type SceneKind } from './domain/model';
import { exportDocument, useCanvasStore, useDebouncedSave, usePerformanceSampler } from './domain/store';

type Engine = 'xyflow' | 'pixi' | 'hybrid';
const engines: { id: Engine; name: string; note: string }[] = [
  { id: 'xyflow', name: '@xyflow/react', note: 'DOM 节点 + React Flow 关系层' },
  { id: 'pixi', name: 'PixiJS', note: 'Canvas/WebGL 自主绘制与命中' },
  { id: 'hybrid', name: 'DOM + PixiJS', note: 'Pixi 背景/关系 + DOM 富交互' },
];
const kinds: { id: NodeKind; label: string }[] = [
  { id: 'text', label: '文本' }, { id: 'image', label: '图片' }, { id: 'reference', label: '参考' },
  { id: 'modelTask', label: 'Mock 任务' }, { id: 'output', label: '输出' }, { id: 'group', label: '分组' },
];

export default function App() {
  const [engine, setEngine] = useState<Engine>('xyflow');
  const [count, setCount] = useState(100);
  const [scene, setScene] = useState<SceneKind>('mixed');
  const [seed] = useState(20261130);
  const [revision, setRevision] = useState(0);
  const [renderedObjects, setRenderedObjects] = useState(0);
  const [renderer, setRenderer] = useState('初始化中');
  const [notice, setNotice] = useState('节点可独立存在；连线只是可选关系，不会自动执行');
  const initial = useMemo(() => createFixture(count, scene, seed), [count, scene, seed, revision]);
  const store = useCanvasStore(initial);
  useEffect(() => { store.replace(createFixture(count, scene, seed)); }, [count, scene, seed]);
  const storageKey = 'jyos-canvas-spike:' + count + ':' + scene + ':' + seed;
  useDebouncedSave(store.document, storageKey);
  const performance = usePerformanceSampler(store.document, engine, renderedObjects);
  const updateNode = useCallback((id: string, update: (node: CanvasDocument['nodes'][number]) => CanvasDocument['nodes'][number]) => {
    store.setDocument((current) => ({ ...current, nodes: current.nodes.map((node) => node.id === id ? update(node) : node) }));
  }, [store.setDocument]);
  const editText = useCallback((id: string, text: string) => updateNode(id, (node) => ({ ...node, text })), [updateNode]);
  const runTask = useCallback((id: string) => {
    const node = store.document.nodes.find((item) => item.id === id);
    if (!node?.taskStatus) return;
    store.runTask(id);
    setNotice('Mock Task：' + node.taskStatus + ' → 本地状态推进；未调用 Provider');
  }, [store.document.nodes, store.runTask]);
  const onReady = useCallback((info: { renderedObjects: number; renderer: string }) => { setRenderedObjects(info.renderedObjects); setRenderer(info.renderer); }, []);
  const engineProps = {
    document: store.document, selection: store.selection, viewport: store.document.viewport,
    onSelect: (nodeIds: string[]) => store.setSelection({ nodeIds: [...new Set(nodeIds)], edgeId: null }),
    onSelectEdge: (edgeId: string | null) => store.setSelection({ nodeIds: [], edgeId }),
    onMoveNodes: store.moveNodes,
    onResizeNode: (id: string, width: number, height: number) => updateNode(id, (node) => ({ ...node, width, height })),
    onViewportChange: (viewport: CanvasDocument['viewport']) => store.setDocument((current) => ({ ...current, viewport })),
    onConnect: (source: string, target: string) => { try { store.connect(source, target); setNotice('已创建关系连线（不会执行工作流）'); } catch (error) { setNotice(error instanceof Error ? error.message : '连接失败'); } },
    onDeleteEdge: (id: string) => store.setDocument((current) => ({ ...current, edges: current.edges.filter((edge) => edge.id !== id) })),
    onReady,
  };
  const importFixture = () => {
    store.replace(createFixture(count, scene, seed));
    setNotice('已从同一固定 seed 重新加载 Fixture');
  };
  const connectSample = () => {
    const source = store.document.nodes.find((node) => node.kind === 'text');
    const task = store.document.nodes.find((node) => node.kind === 'modelTask');
    if (source && task) engineProps.onConnect(source.id, task.id);
  };
  const resetViewport = () => store.setDocument((current) => ({ ...current, viewport: { x: 150, y: 105, zoom: 0.82 } }));
  const moveViewport = (dx: number, dy: number) => store.setDocument((current) => ({ ...current, viewport: { ...current.viewport, x: current.viewport.x + dx, y: current.viewport.y + dy } }));
  const zoomViewport = (factor: number) => store.setDocument((current) => ({ ...current, viewport: { ...current.viewport, zoom: Math.max(.2, Math.min(2, current.viewport.zoom * factor)) } }));
  const stats = useMemo(() => {
    const kindsCount = store.document.nodes.reduce<Record<string, number>>((acc, node) => { acc[node.kind] = (acc[node.kind] ?? 0) + 1; return acc; }, {});
    return kindsCount;
  }, [store.document.nodes]);
  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark">JY</div><div><strong>画布引擎技术验证</strong><small>自由创作 × 可选节点关系</small></div></div>
      <div className="top-meta"><span className="live-dot" /> 离线 Fixture <span className="divider-v" /> Mock Provider</div>
      <button className="quiet-button" onClick={() => exportDocument(store.document)}>导出 JSON</button>
    </header>
    <section className="toolbar">
      <div className="tool-group"><span className="tool-label">渲染路线</span>{engines.map((item) => <button key={item.id} className={'engine-tab ' + (engine === item.id ? 'active' : '')} onClick={() => setEngine(item.id)}>{item.name}</button>)}</div>
      <div className="tool-group"><span className="tool-label">数据规模</span>{[100, 500, 1000].map((value) => <button key={value} className={'chip ' + (count === value ? 'active' : '')} onClick={() => { setCount(value); setRevision((n) => n + 1); }}>{value}</button>)}</div>
      <div className="tool-group"><span className="tool-label">场景</span><select value={scene} onChange={(event) => { setScene(event.target.value as SceneKind); setRevision((n) => n + 1); }}><option value="free">自由创作</option><option value="relationship">关系表达</option><option value="media-dense">媒体密集</option><option value="mixed">混合场景</option></select></div>
      <button className="quiet-button" onClick={importFixture}>重载数据</button>
    </section>
    <section className="workspace">
      <aside className="left-panel">
        <div className="panel-heading"><span>添加内容</span><small>自由放置</small></div>
        {kinds.map((kind) => <button className="add-node" key={kind.id} onClick={() => store.addNode(kind.id)}><span className={'kind-icon kind-' + kind.id}>{kind.id === 'text' ? 'T' : kind.id === 'image' ? '▧' : kind.id === 'reference' ? '⌁' : kind.id === 'modelTask' ? '✳' : kind.id === 'output' ? '↗' : '▦'}</span>{kind.label}<span>＋</span></button>)}
        <div className="panel-separator" />
        <div className="panel-heading"><span>视口</span><small>{Math.round(store.document.viewport.zoom * 100)}%</small></div>
        <div className="viewport-controls"><button onClick={() => zoomViewport(1.15)}>＋</button><button onClick={() => zoomViewport(.87)}>−</button><button onClick={resetViewport}>适配</button></div>
        <div className="viewport-controls"><button onClick={() => moveViewport(90, 0)}>←</button><button onClick={() => moveViewport(-90, 0)}>→</button><button onClick={() => moveViewport(0, 90)}>↑</button><button onClick={() => moveViewport(0, -90)}>↓</button></div>
        <div className="panel-separator" />
        <div className="panel-heading"><span>编辑历史</span><small>Command</small></div>
        <div className="viewport-controls"><button disabled={!store.canUndo} onClick={store.undo}>撤销</button><button disabled={!store.canRedo} onClick={store.redo}>重做</button></div>
        <button className="danger-button" disabled={!store.selection.nodeIds.length} onClick={store.deleteSelected}>删除所选节点</button>
        <div className="panel-separator" />
        <div className="panel-heading"><span>关系验证</span><small>可选</small></div>
        <button className="secondary-button" onClick={connectSample}>连接示例 Text → Task</button>
        <p className="panel-note">连接只表达输入 / 引用 / 任务关系，不会自动运行整张画布。</p>
      </aside>
      <section className="canvas-column">
        <div className="canvas-caption"><div><strong>{store.document.title}</strong><span>{engines.find((item) => item.id === engine)?.note}</span></div><span className="canvas-counter">{store.document.nodes.length} 节点 · {store.document.edges.length} 连线</span></div>
        {engine === 'xyflow' ? <XyflowEngine {...engineProps} onEditText={editText} onTask={runTask} /> : engine === 'pixi' ? <PixiEngine {...engineProps} onEditText={editText} /> : <HybridEngine {...engineProps} onEditText={editText} onTask={runTask} />}
        <div className="canvas-footer"><span>{notice}</span><span>seed {seed} · SHA {store.hash}</span></div>
      </section>
      <aside className="right-panel">
        <div className="panel-heading"><span>验证观测</span><small>Live metrics</small></div>
        <div className="metric-grid"><div><small>节点数</small><strong>{performance.nodeCount}</strong></div><div><small>连线数</small><strong>{store.document.edges.length}</strong></div><div><small>渲染对象</small><strong>{renderedObjects}</strong></div><div><small>长帧数</small><strong>{performance.longFrames}</strong></div></div>
        <div className="metric-row"><span>Frame P50</span><strong>{performance.frameP50?.toFixed(2) ?? '—'} ms</strong></div>
        <div className="metric-row"><span>Frame P95</span><strong>{performance.frameP95?.toFixed(2) ?? '—'} ms</strong></div>
        <div className="metric-row"><span>渲染器</span><strong>{renderer}</strong></div>
        <div className="metric-row"><span>文档摘要</span><strong>{store.hash}</strong></div>
        <div className="panel-separator" />
        <div className="panel-heading"><span>节点分布</span><small>Fixture</small></div>
        {kinds.map((kind) => <div className="distribution-row" key={kind.id}><span>{kind.label}</span><strong>{stats[kind.id] ?? 0}</strong><div><i style={{ width: ((stats[kind.id] ?? 0) / count * 100) + '%' }} /></div></div>)}
        <div className="panel-separator" />
        <div className="panel-heading"><span>交互说明</span><small>快捷键</small></div>
        <p className="panel-note">React Flow：Shift 多选，拖动画布平移，Delete 删除。Pixi / 混合：通过面板控制视口，点击节点选择；文本可在混合路线中编辑。</p>
        <p className="panel-note">本地自动保存：400ms 防抖 · 刷新后恢复相同 Fixture。所有任务状态均为 Mock。</p>
      </aside>
    </section>
  </main>;
}
