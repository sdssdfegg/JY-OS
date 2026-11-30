import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { Application, Assets, Container, Graphics, Rectangle, Sprite, Text, TextStyle, type Texture } from 'pixi.js';
import { ASSET_IDS, ASSET_URLS, type CanvasNode } from '../domain/model';
import type { EngineProps } from './contracts';

type NodeView = { root: Container; box: Graphics; title: Text; body: Text; image: Sprite; status: Text; taskButton: Graphics; taskLabel: Text; inputPort: Graphics; outputPort: Graphics; resize: Graphics };
type Runtime = { app: Application; world: Container; edges: Container; nodes: Container; overlay: Graphics; views: Map<string, NodeView>; textures: Map<string, Texture> };

export function PixiEngine(props: EngineProps) {
  const host = useRef<HTMLDivElement>(null);
  const runtime = useRef<Runtime | null>(null);
  const latest = useRef(props); latest.current = props;
  const pendingSource = useRef<string | null>(null);
  const spacePressed = useRef(false);
  const [ready, setReady] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const lastTextTap = useRef<{ nodeId: string; at: number } | null>(null);
  const [pickerId, setPickerId] = useState('');
  const editingNode = props.document.nodes.find((node) => node.id === editingId);

  useEffect(() => {
    let disposed = false, initialized = false, destroyed = false;
    const app = new Application();
    const destroyApp = () => { if (!initialized || destroyed) return; destroyed = true; app.destroy(true, { children: true, texture: false }); };
    void (async () => {
      await app.init({ background: '#f7f8fc', antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio || 1, 2), resizeTo: host.current ?? undefined, preference: 'webgl' });
      initialized = true;
      const textures = new Map<string, Texture>();
      for (const id of ASSET_IDS) textures.set(id, await Assets.load<Texture>(ASSET_URLS[id]));
      if (disposed || !host.current) { destroyApp(); return; }
      const world = new Container(), grid = new Graphics();
      for (let x = -20000; x <= 20000; x += 48) grid.moveTo(x, -20000).lineTo(x, 20000);
      for (let y = -20000; y <= 20000; y += 48) grid.moveTo(-20000, y).lineTo(20000, y);
      grid.stroke({ color: '#e5e8f0', width: 1 });
      const edges = new Container(), nodes = new Container(), overlay = new Graphics();
      world.addChild(grid, edges, nodes); app.stage.addChild(world, overlay);
      runtime.current = { app, world, edges, nodes, overlay, views: new Map(), textures };
      host.current.appendChild(app.canvas);
      host.current.setAttribute('data-loaded-textures', String(textures.size));
      host.current.setAttribute('data-engine-ready', 'true');
      setReady(true);
      latest.current.onReady({ renderedObjects: 0, renderer: 'PixiJS WebGL + cached SVG textures' });
    })().catch((error) => host.current?.setAttribute('data-init-error', error instanceof Error ? error.message : 'Pixi 初始化失败'));
    const keyDown = (event: KeyboardEvent) => { if (event.code === 'Space' && !['INPUT', 'TEXTAREA'].includes((event.target as HTMLElement)?.tagName ?? '')) spacePressed.current = true; };
    const keyUp = (event: KeyboardEvent) => { if (event.code === 'Space') spacePressed.current = false; };
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp);
    return () => {
      disposed = true; window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp);
      runtime.current = null; destroyApp();
    };
  }, []);

  useEffect(() => {
    const rt = runtime.current;
    if (!rt || !ready) return;
    rt.world.position.set(props.viewport.x, props.viewport.y);
    rt.world.scale.set(props.viewport.zoom);
    const nodeMap = new Map(props.document.nodes.map((node) => [node.id, node]));
    const wanted = new Set(nodeMap.keys());
    for (const [id, view] of rt.views) {
      if (!wanted.has(id)) { rt.nodes.removeChild(view.root); view.root.destroy({ children: true }); rt.views.delete(id); }
    }
    const makeView = (node: CanvasNode): NodeView => {
      const root = new Container(); root.eventMode = 'static'; root.cursor = 'grab';
      root.hitArea = new Rectangle(0, 0, node.width, node.kind === 'group' ? 48 : node.height);
      const box = new Graphics();
      const title = new Text({ text: node.title, style: new TextStyle({ fontFamily: 'Arial', fontSize: 14, fontWeight: '600', fill: '#25314b' }) });
      const body = new Text({ text: node.text ?? '', style: new TextStyle({ fontFamily: 'Arial', fontSize: 11, fill: '#5b6579', wordWrap: true, wordWrapWidth: node.width - 30, lineHeight: 16 }) });
      const image = new Sprite(); image.roundPixels = true;
      const status = new Text({ text: '', style: new TextStyle({ fontFamily: 'Arial', fontSize: 11, fill: '#476b54' }) });
      const taskButton = new Graphics();
      const taskLabel = new Text({ text: '推进', style: new TextStyle({ fontFamily: 'Arial', fontSize: 10, fill: '#5269ae', fontWeight: '600' }) });
      const inputPort = new Graphics(), outputPort = new Graphics(), resize = new Graphics();
      root.addChild(box, image, title, body, status, taskButton, taskLabel, inputPort, outputPort, resize);
      const view = { root, box, title, body, image, status, taskButton, taskLabel, inputPort, outputPort, resize };
      root.on('pointerdown', (event) => {
        const native = event.nativeEvent as PointerEvent; native.stopPropagation();
        const selected = latest.current.selection.nodeIds;
        const moving = selected.includes(node.id) ? [...selected] : [node.id];
        latest.current.onSelect(native.shiftKey ? [...new Set([...selected, node.id])] : moving);
        latest.current.onBeginGesture();
        const startX = native.clientX, startY = native.clientY, zoom = latest.current.viewport.zoom;
        let lastX = 0, lastY = 0;
        const move = (e: PointerEvent) => {
          const dx = (e.clientX - startX) / zoom, dy = (e.clientY - startY) / zoom;
          latest.current.onMoveNodes(moving, dx - lastX, dy - lastY); lastX = dx; lastY = dy;
        };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); latest.current.onEndGesture(); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up, { once: true });
      });
      root.on('pointertap', (event) => {
        const native = event.nativeEvent as PointerEvent;
        // pointerdown already applies Shift-additive selection. Do not toggle
        // again here; only a completed non-Shift tap collapses a multi-selection.
        if (!native.shiftKey) latest.current.onSelect([node.id]);
        if (node.kind === 'text') {
          // Pixi's native pointer event detail is not a reliable click count.
          // Detect two completed taps on the same text node instead, independent
          // of canvas zoom and React/Pixi view reconstruction between taps.
          const now = performance.now();
          const previous = lastTextTap.current;
          if (previous?.nodeId === node.id && now - previous.at <= 420) {
            setEditingId(node.id);
            lastTextTap.current = null;
          } else {
            lastTextTap.current = { nodeId: node.id, at: now };
          }
        }
      });
      view.inputPort.eventMode = 'static'; view.inputPort.cursor = 'crosshair';
      view.inputPort.on('pointerdown', (event) => {
        event.stopPropagation(); (event.nativeEvent as PointerEvent).stopPropagation();
        if (pendingSource.current) { latest.current.onConnect(pendingSource.current, node.id); pendingSource.current = null; }
      });
      view.outputPort.eventMode = 'static'; view.outputPort.cursor = 'crosshair';
      view.outputPort.on('pointerdown', (event) => {
        event.stopPropagation(); (event.nativeEvent as PointerEvent).stopPropagation();
        pendingSource.current = node.id; latest.current.onSelect([node.id]);
      });
      view.taskButton.eventMode = 'static'; view.taskButton.cursor = 'pointer';
      view.taskButton.on('pointerdown', (event) => { event.stopPropagation(); (event.nativeEvent as PointerEvent).stopPropagation(); });
      view.taskButton.on('pointertap', (event) => { event.stopPropagation(); latest.current.onTask(node.id); });
      view.taskLabel.eventMode = 'none';
      view.resize.eventMode = 'static'; view.resize.cursor = 'nwse-resize';
      view.resize.on('pointerdown', (event) => {
        event.stopPropagation(); const native = event.nativeEvent as PointerEvent; native.stopPropagation();
        const currentNode = latest.current.document.nodes.find((item) => item.id === node.id);
        if (!currentNode) return;
        latest.current.onBeginGesture();
        const startX = native.clientX, startY = native.clientY, startW = currentNode.width, startH = currentNode.height, zoom = latest.current.viewport.zoom;
        const move = (e: PointerEvent) => latest.current.onResizeNode(node.id, startW + (e.clientX - startX) / zoom, startH + (e.clientY - startY) / zoom);
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); latest.current.onEndGesture(); };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', up, { once: true });
      });
      rt.nodes.addChild(root); rt.views.set(node.id, view); return view;
    };
    for (const node of props.document.nodes) {
      const view = rt.views.get(node.id) ?? makeView(node);
      const selected = props.selection.nodeIds.includes(node.id);
      view.root.position.set(node.x, node.y); view.root.zIndex = node.kind === 'group' ? 0 : node.zIndex;
      view.root.hitArea = new Rectangle(0, 0, node.width, node.kind === 'group' ? 48 : node.height);
      view.box.clear().roundRect(0, 0, node.width, node.height, node.kind === 'group' ? 18 : 12)
        .fill({ color: node.kind === 'group' ? '#eaf0ff' : '#ffffff', alpha: node.kind === 'group' ? .82 : 1 })
        .stroke({ color: selected ? '#5579df' : (node.kind === 'group' ? '#bac8eb' : '#dfe4ee'), width: selected ? 2.5 : 1 });
      view.title.text = node.title; view.title.position.set(14, 13);
      view.body.text = node.text ?? ''; view.body.visible = node.kind === 'text'; view.body.position.set(14, 52); view.body.style.wordWrapWidth = node.width - 28;
      const assetId = node.assetIds[0];
      view.image.visible = Boolean(assetId && (node.kind === 'image' || node.kind === 'reference'));
      if (assetId) { view.image.texture = rt.textures.get(assetId) ?? view.image.texture; view.image.position.set(12, 50); view.image.width = node.width - 24; view.image.height = node.height - 64; }
      view.status.text = node.taskStatus ? 'Mock · ' + node.taskStatus : ''; view.status.position.set(14, node.height - 27); view.status.visible = node.kind === 'modelTask';
      view.taskButton.visible = node.kind === 'modelTask';
      view.taskButton.clear().roundRect(node.width - 98, node.height - 36, 84, 24, 6).fill('#eef2ff');
      view.taskLabel.visible = node.kind === 'modelTask'; view.taskLabel.position.set(node.width - 76, node.height - 31);
      view.inputPort.visible = node.ports.some((port) => port.direction === 'input');
      view.inputPort.clear().circle(0, node.height / 2, 7).fill('#7187c5').stroke({ color: '#ffffff', width: 2 });
      view.outputPort.visible = node.ports.some((port) => port.direction === 'output');
      view.outputPort.clear().circle(node.width, node.height / 2, 7).fill('#7187c5').stroke({ color: '#ffffff', width: 2 });
      view.resize.clear().roundRect(node.width - 13, node.height - 13, 11, 11, 2).fill('#8c9ed4');
    }
    rt.nodes.sortableChildren = true; rt.edges.removeChildren();
    for (const edge of props.document.edges) {
      const source = nodeMap.get(edge.source), target = nodeMap.get(edge.target);
      if (!source || !target) continue;
      const line = new Graphics().moveTo(source.x + source.width, source.y + source.height / 2)
        .bezierCurveTo(source.x + source.width + 70, source.y + source.height / 2, target.x - 70, target.y + target.height / 2, target.x, target.y + target.height / 2)
        .stroke({ color: props.selection.edgeId === edge.id ? '#536fd0' : '#8794b1', width: props.selection.edgeId === edge.id ? 3 : 2 });
      line.eventMode = 'static'; line.cursor = 'pointer';
      line.on('pointerdown', (event) => { event.stopPropagation(); (event.nativeEvent as PointerEvent).stopPropagation(); });
      line.on('pointertap', () => latest.current.onSelectEdge(edge.id));
      rt.edges.addChild(line);
    }
    host.current?.setAttribute('data-rendered-group-count', String(props.document.nodes.filter((node) => node.kind === 'group').length));
    host.current?.setAttribute('data-rendered-node-count', String(rt.nodes.children.length));
    latest.current.onReady({ renderedObjects: rt.nodes.children.length + rt.edges.children.length, renderer: 'PixiJS WebGL + cached SVG textures' });
  }, [ready, props.document, props.selection, props.viewport]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const canvas = host.current?.querySelector('canvas'); if (event.target !== canvas) return;
    const rect = host.current!.getBoundingClientRect(), startX = event.clientX - rect.left, startY = event.clientY - rect.top;
    const pan = event.button === 1 || event.button === 2 || spacePressed.current, startViewport = latest.current.viewport;
    let moved = false; event.currentTarget.setPointerCapture(event.pointerId);
    const onMove = (move: PointerEvent) => {
      const dx = move.clientX - rect.left - startX, dy = move.clientY - rect.top - startY;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      if (pan) latest.current.onViewportChange({ ...startViewport, x: startViewport.x + dx, y: startViewport.y + dy });
      else runtime.current?.overlay.clear().rect(startX, startY, dx, dy).fill({ color: '#7890dc', alpha: .1 }).stroke({ color: '#7187c5', width: 1 });
    };
    const onUp = (up: PointerEvent) => {
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); runtime.current?.overlay.clear();
      const dx = up.clientX - rect.left - startX, dy = up.clientY - rect.top - startY;
      if (!pan && moved) {
        const x1 = Math.min(startX, startX + dx), x2 = Math.max(startX, startX + dx), y1 = Math.min(startY, startY + dy), y2 = Math.max(startY, startY + dy), v = latest.current.viewport;
        const hits = latest.current.document.nodes.filter((node) => {
          const sx = node.x * v.zoom + v.x, sy = node.y * v.zoom + v.y;
          return sx < x2 && sx + node.width * v.zoom > x1 && sy < y2 && sy + node.height * v.zoom > y1;
        }).map((node) => node.id);
        latest.current.onSelect(up.shiftKey ? [...new Set([...latest.current.selection.nodeIds, ...hits])] : hits);
      } else if (!pan && !moved) latest.current.onSelect([]);
    };
    window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp, { once: true });
  };
  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault(); const rect = host.current!.getBoundingClientRect(), viewport = latest.current.viewport;
    const x = event.clientX - rect.left, y = event.clientY - rect.top, worldX = (x - viewport.x) / viewport.zoom, worldY = (y - viewport.y) / viewport.zoom;
    const zoom = Math.max(.15, Math.min(2.5, viewport.zoom * (event.deltaY < 0 ? 1.1 : .9)));
    latest.current.onViewportChange({ x: x - worldX * zoom, y: y - worldY * zoom, zoom });
  };
  const zoom = props.viewport.zoom;
  const surfaceRect = host.current?.getBoundingClientRect();
  const worldLeft = -props.viewport.x / zoom, worldTop = -props.viewport.y / zoom;
  const worldRight = ((surfaceRect?.width ?? 1000) - props.viewport.x) / zoom;
  const worldBottom = ((surfaceRect?.height ?? 700) - props.viewport.y) / zoom;
  const pickerNodes = props.document.nodes.filter((node) => node.x < worldRight && node.x + node.width > worldLeft && node.y < worldBottom && node.y + node.height > worldTop).slice(0, 120);
  return <div className="engine-surface pixi-surface" ref={host} aria-label="PixiJS 自由画布" data-engine="pixi" data-testid="engine-surface" onPointerDown={onPointerDown} onWheel={onWheel} onContextMenu={(event) => event.preventDefault()}>
    {editingNode?.kind === 'text' && <textarea className="pixi-text-editor" aria-label="文本节点内容" value={editingNode.text ?? ''} style={{ left: editingNode.x * zoom + props.viewport.x, top: editingNode.y * zoom + props.viewport.y + 42 * zoom, width: editingNode.width * zoom - 20, height: Math.max(70, editingNode.height * zoom - 50) }} onFocus={props.onBeginGesture} onBlur={() => { props.onEndGesture(); setEditingId(null); }} onChange={(event) => props.onEditText(editingNode.id, event.target.value)} onPointerDown={(event) => event.stopPropagation()} autoFocus />}
    <div className="pixi-node-picker">
      <label htmlFor="pixi-node-picker">键盘选择可见节点</label>
      <select id="pixi-node-picker" aria-label="键盘选择可见节点" value={pickerId} onChange={(event) => setPickerId(event.target.value)}>
        <option value="">选择当前视口节点…</option>
        {pickerNodes.map((node) => <option key={node.id} value={node.id}>{node.kind} · {node.title} · {node.id}</option>)}
      </select>
      <button type="button" onClick={() => { if (pickerId) props.onSelect([pickerId]); }}>选中</button>
    </div>
    <div className="engine-help">滚轮缩放 · 空白拖框选 · 空格/中键拖动画布 · 双击文本编辑 · 端口点击连接</div>
  </div>;
}
