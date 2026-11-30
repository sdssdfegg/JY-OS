import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { Application, Container, Graphics } from 'pixi.js';
import type { EngineProps } from './contracts';
import { NodeCard } from './NodeCard';

export function HybridEngine(props: EngineProps) {
  const host = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const worldRef = useRef<Container | null>(null);
  const edgesRef = useRef<Container | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const pendingSource = useRef<string | null>(null);
  const spacePressed = useRef(false);
  const marqueeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false, initialized = false, destroyed = false;
    const app = new Application();
    const destroyApp = () => { if (!initialized || destroyed) return; destroyed = true; app.destroy(true, { children: true, texture: false }); };
    void (async () => {
      await app.init({ background: '#f7f8fc', antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio || 1, 2), resizeTo: host.current ?? undefined, preference: 'webgl' });
      initialized = true;
      if (disposed || !host.current) { destroyApp(); return; }
      const world = new Container(), grid = new Graphics(), edges = new Container();
      for (let x = -20000; x <= 20000; x += 48) grid.moveTo(x, -20000).lineTo(x, 20000);
      for (let y = -20000; y <= 20000; y += 48) grid.moveTo(-20000, y).lineTo(20000, y);
      grid.stroke({ color: '#e5e8f0', width: 1 });
      world.addChild(grid, edges); app.stage.addChild(world); host.current.prepend(app.canvas);
      appRef.current = app; worldRef.current = world; edgesRef.current = edges;
      host.current.setAttribute('data-engine-ready', 'true');
      latest.current.onReady({ renderedObjects: 1, renderer: 'PixiJS WebGL backdrop/edges + DOM/React nodes' });
    })().catch((error) => host.current?.setAttribute('data-init-error', error instanceof Error ? error.message : 'Pixi 初始化失败'));
    const keyDown = (event: KeyboardEvent) => { if (event.code === 'Space' && !['INPUT', 'TEXTAREA'].includes((event.target as HTMLElement)?.tagName ?? '')) spacePressed.current = true; };
    const keyUp = (event: KeyboardEvent) => { if (event.code === 'Space') spacePressed.current = false; };
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp);
    return () => {
      disposed = true; window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp);
      appRef.current = null; worldRef.current = null; edgesRef.current = null; destroyApp();
    };
  }, []);

  useEffect(() => {
    const world = worldRef.current, edgeLayer = edgesRef.current;
    if (!world || !edgeLayer) return;
    world.position.set(props.viewport.x, props.viewport.y); world.scale.set(props.viewport.zoom);
    edgeLayer.removeChildren();
    const nodeMap = new Map(props.document.nodes.map((node) => [node.id, node]));
    for (const edge of props.document.edges) {
      const source = nodeMap.get(edge.source), target = nodeMap.get(edge.target);
      if (!source || !target) continue;
      const line = new Graphics().moveTo(source.x + source.width, source.y + source.height / 2)
        .bezierCurveTo(source.x + source.width + 72, source.y + source.height / 2, target.x - 72, target.y + target.height / 2, target.x, target.y + target.height / 2)
        .stroke({ color: props.selection.edgeId === edge.id ? '#536fd0' : '#8794b1', width: props.selection.edgeId === edge.id ? 3 : 2 });
      line.eventMode = 'static'; line.cursor = 'pointer';
      line.on('pointerdown', (event) => { event.stopPropagation(); (event.nativeEvent as PointerEvent).stopPropagation(); });
      line.on('pointertap', () => latest.current.onSelectEdge(edge.id));
      edgeLayer.addChild(line);
    }
    host.current?.setAttribute('data-rendered-group-count', String(props.document.nodes.filter((node) => node.kind === 'group').length));
    host.current?.setAttribute('data-rendered-node-count', String(props.document.nodes.length));
  }, [props.document, props.viewport, props.selection.edgeId]);

  const portClick = useCallback((nodeId: string, direction: 'input' | 'output') => {
    if (direction === 'output') { pendingSource.current = nodeId; latest.current.onSelect([nodeId]); return; }
    if (pendingSource.current) { latest.current.onConnect(pendingSource.current, nodeId); pendingSource.current = null; }
  }, []);
  const beginNodeDrag = (event: ReactPointerEvent<HTMLDivElement>, nodeId: string) => {
    if ((event.target as HTMLElement).closest('textarea,button')) return;
    event.stopPropagation();
    const selected = latest.current.selection.nodeIds, shift = event.shiftKey;
    const ids = selected.includes(nodeId) ? [...selected] : [nodeId];
    latest.current.onSelect(shift ? [...new Set([...selected, nodeId])] : ids);
    latest.current.onBeginGesture();
    const startX = event.clientX, startY = event.clientY, zoom = latest.current.viewport.zoom;
    let lastX = 0, lastY = 0, moved = false;
    const move = (e: PointerEvent) => {
      const screenDx = e.clientX - startX, screenDy = e.clientY - startY;
      if (Math.abs(screenDx) + Math.abs(screenDy) > 3) moved = true;
      if (!moved) return;
      const dx = screenDx / zoom, dy = screenDy / zoom;
      latest.current.onMoveNodes(ids, dx - lastX, dy - lastY); lastX = dx; lastY = dy;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      // A plain click collapses a marquee/multi-selection; only a real drag
      // preserves the group, while Shift-click keeps the additive selection.
      if (!moved && !shift) latest.current.onSelect([nodeId]);
      latest.current.onEndGesture();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
  };
  const beginResize = (event: ReactPointerEvent<HTMLButtonElement>, nodeId: string, width: number, height: number) => {
    event.stopPropagation(); latest.current.onBeginGesture();
    const startX = event.clientX, startY = event.clientY, zoom = latest.current.viewport.zoom;
    const move = (e: PointerEvent) => latest.current.onResizeNode(nodeId, width + (e.clientX - startX) / zoom, height + (e.clientY - startY) / zoom);
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); latest.current.onEndGesture(); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up, { once: true });
  };
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const canvas = host.current?.querySelector('canvas');
    if (event.target !== canvas) return;
    const rect = host.current!.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top;
    const start = latest.current.viewport, pan = event.button === 1 || event.button === 2 || spacePressed.current;
    let moved = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    const move = (e: PointerEvent) => {
      const dx = e.clientX - rect.left - x, dy = e.clientY - rect.top - y;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      if (pan) latest.current.onViewportChange({ ...start, x: start.x + dx, y: start.y + dy });
      else if (marqueeRef.current) {
        Object.assign(marqueeRef.current.style, { display: 'block', left: Math.min(x, x + dx) + 'px', top: Math.min(y, y + dy) + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px' });
      }
    };
    const up = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      if (marqueeRef.current) marqueeRef.current.style.display = 'none';
      if (!pan && moved) {
        const dx = e.clientX - rect.left - x, dy = e.clientY - rect.top - y;
        const x1 = Math.min(x, x + dx), x2 = Math.max(x, x + dx), y1 = Math.min(y, y + dy), y2 = Math.max(y, y + dy), v = latest.current.viewport;
        const hits = latest.current.document.nodes.filter((node) => {
          const sx = node.x * v.zoom + v.x, sy = node.y * v.zoom + v.y;
          return sx < x2 && sx + node.width * v.zoom > x1 && sy < y2 && sy + node.height * v.zoom > y1;
        }).map((node) => node.id);
        latest.current.onSelect(e.shiftKey ? [...new Set([...latest.current.selection.nodeIds, ...hits])] : hits);
      } else if (!pan && !moved) latest.current.onSelect([]);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up, { once: true });
  };
  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const rect = host.current!.getBoundingClientRect(), v = latest.current.viewport;
    const x = event.clientX - rect.left, y = event.clientY - rect.top, wx = (x - v.x) / v.zoom, wy = (y - v.y) / v.zoom;
    const zoom = Math.max(.15, Math.min(2.5, v.zoom * (event.deltaY < 0 ? 1.1 : .9)));
    latest.current.onViewportChange({ x: x - wx * zoom, y: y - wy * zoom, zoom });
  };
  const zoom = props.viewport.zoom;
  return <div className="engine-surface hybrid-surface" ref={host} data-engine="hybrid" data-testid="engine-surface" onPointerDown={onPointerDown} onWheel={onWheel} onContextMenu={(event) => event.preventDefault()}>
    <div className="hybrid-dom-layer" style={{ transform: 'translate(' + props.viewport.x + 'px,' + props.viewport.y + 'px) scale(' + zoom + ')', transformOrigin: '0 0' }}>
      {props.document.nodes.map((node) => <div key={node.id} className={'hybrid-node ' + (node.kind === 'group' ? 'hybrid-group' : '')} style={{ left: node.x, top: node.y, width: node.width, height: node.height, zIndex: node.kind === 'group' ? 0 : node.zIndex }} data-node-id={node.id} onPointerDown={(event) => beginNodeDrag(event, node.id)}>
        <NodeCard node={node} selected={props.selection.nodeIds.includes(node.id)} onEdit={(text) => props.onEditText(node.id, text)} onEditStart={props.onBeginGesture} onEditEnd={props.onEndGesture} onFocusNode={(nodeId) => props.onSelect([nodeId])} onTask={() => props.onTask(node.id)} onPortClick={portClick} onResizeStart={(event) => beginResize(event, node.id, node.width, node.height)} />
      </div>)}
    </div>
    <div ref={marqueeRef} className="selection-marquee" />
    <div className="engine-help">滚轮缩放 · 空白拖框选 · 空格/中键拖动画布 · DOM 端口点击连接</div>
  </div>;
}
