import { useEffect, useRef, useState } from 'react';
import { Application, Container, Graphics } from 'pixi.js';
import type { EngineProps } from './contracts';
import { NodeCard } from './NodeCard';

export function HybridEngine(props: EngineProps & { onEditText: (id: string, text: string) => void; onTask: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const appRef = useRef<Application | null>(null);
  const callbacks = useRef(props);
  callbacks.current = props;
  useEffect(() => {
    let disposed = false;
    const app = new Application();
    void (async () => {
      await app.init({ background: '#f7f8fc', antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio || 1, 2), resizeTo: host.current ?? undefined, preference: 'webgl' });
      if (disposed || !host.current) { app.destroy(true); return; }
      host.current.appendChild(app.canvas); appRef.current = app; setReady(true);
    })();
    return () => { disposed = true; appRef.current = null; app.destroy(true, { children: true, texture: false }); };
  }, []);
  useEffect(() => {
    const app = appRef.current;
    if (!app) return;
    const layer = app.stage;
    layer.removeChildren();
    const world = new Container(); world.position.set(props.viewport.x, props.viewport.y); world.scale.set(props.viewport.zoom); layer.addChild(world);
    const grid = new Graphics();
    for (let x = -10000; x <= 10000; x += 48) grid.moveTo(x, -10000).lineTo(x, 10000);
    for (let y = -10000; y <= 10000; y += 48) grid.moveTo(-10000, y).lineTo(10000, y);
    grid.stroke({ color: '#e5e8f0', width: 1 / props.viewport.zoom }); world.addChild(grid);
    for (const edge of props.document.edges) {
      const source = props.document.nodes.find((node) => node.id === edge.source), target = props.document.nodes.find((node) => node.id === edge.target);
      if (source && target) world.addChild(new Graphics().moveTo(source.x + source.width, source.y + source.height / 2).bezierCurveTo(source.x + source.width + 70, source.y + source.height / 2, target.x - 70, target.y + target.height / 2, target.x, target.y + target.height / 2).stroke({ color: '#8794b1', width: 2 / props.viewport.zoom }));
    }
    for (const node of props.document.nodes) world.addChild(new Graphics().roundRect(node.x, node.y, node.width, node.height, 12).fill(node.kind === 'group' ? '#eaf0ff' : '#fff').stroke({ color: '#e0e5ef', width: 1 / props.viewport.zoom }));
  }, [props.document, props.viewport]);
  const zoom = props.viewport.zoom;
  return <div className="engine-surface hybrid-surface" ref={host} data-engine="hybrid">
    {ready && <div className="hybrid-dom-layer" style={{ transform: 'translate(' + props.viewport.x + 'px,' + props.viewport.y + 'px) scale(' + zoom + ')', transformOrigin: '0 0' }}>
      {props.document.nodes.filter((node) => node.kind !== 'group').map((node) => <div key={node.id} className="hybrid-node" style={{ left: node.x, top: node.y, width: node.width, height: node.height, zIndex: node.zIndex }} onPointerDown={(event) => { event.stopPropagation(); props.onSelect(event.shiftKey ? [...props.selection.nodeIds, node.id] : [node.id]); }}>
        <NodeCard node={node} selected={props.selection.nodeIds.includes(node.id)} onEdit={(text) => props.onEditText(node.id, text)} onTask={() => props.onTask(node.id)} />
      </div>)}
    </div>}
    <div className="engine-help">PixiJS 绘制网格与关系 · DOM 承担富交互节点和键盘焦点</div>
  </div>;
}
