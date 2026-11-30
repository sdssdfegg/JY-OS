import { useEffect, useRef, useState } from 'react';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import type { EngineProps } from './contracts';

export function PixiEngine(props: EngineProps & { onEditText: (id: string, text: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const api = useRef<{ app: Application; layer: Container; nodes: Map<string, Container> } | null>(null);
  const callbacks = useRef(props);
  callbacks.current = props;

  useEffect(() => {
    let disposed = false;
    const app = new Application();
    void (async () => {
      await app.init({ background: '#f7f8fc', antialias: true, autoDensity: true, resolution: Math.min(window.devicePixelRatio || 1, 2), resizeTo: host.current ?? undefined, preference: 'webgl' });
      if (disposed || !host.current) { app.destroy(true); return; }
      host.current.appendChild(app.canvas);
      const layer = new Container();
      app.stage.addChild(layer);
      api.current = { app, layer, nodes: new Map() };
      setReady(true);
      callbacks.current.onReady({ renderedObjects: 0, renderer: 'PixiJS WebGL' });
    })();
    return () => { disposed = true; api.current = null; app.destroy(true, { children: true, texture: false }); };
  }, []);

  useEffect(() => {
    const current = api.current;
    if (!current) return;
    const { layer } = current;
    layer.removeChildren();
    current.nodes.clear();
    const scale = props.viewport.zoom;
    layer.position.set(props.viewport.x, props.viewport.y);
    layer.scale.set(scale);
    const background = new Graphics().rect(-12000, -12000, 24000, 24000).fill('#f7f8fc');
    layer.addChild(background);
    const grid = new Graphics();
    for (let x = -12000; x <= 12000; x += 48) grid.moveTo(x, -12000).lineTo(x, 12000);
    for (let y = -12000; y <= 12000; y += 48) grid.moveTo(-12000, y).lineTo(12000, y);
    grid.stroke({ color: '#e5e8f0', width: 1 / scale });
    layer.addChild(grid);
    const nodeMap = new Map(props.document.nodes.map((node) => [node.id, node]));
    for (const edge of props.document.edges) {
      const source = nodeMap.get(edge.source), target = nodeMap.get(edge.target);
      if (!source || !target) continue;
      const line = new Graphics().moveTo(source.x + source.width, source.y + source.height / 2).bezierCurveTo(source.x + source.width + 70, source.y + source.height / 2, target.x - 70, target.y + target.height / 2, target.x, target.y + target.height / 2).stroke({ color: '#8794b1', width: 2 / scale });
      layer.addChild(line);
    }
    for (const node of props.document.nodes) {
      const group = new Container();
      group.position.set(node.x, node.y);
      group.eventMode = 'static';
      group.cursor = 'pointer';
      const selected = props.selection.nodeIds.includes(node.id);
      const fill = node.kind === 'group' ? '#eaf0ff' : '#ffffff';
      const card = new Graphics().roundRect(0, 0, node.width, node.height, 12).fill(fill).stroke({ color: selected ? '#5579df' : '#dfe4ee', width: selected ? 2.5 : 1 });
      group.addChild(card);
      const title = new Text({ text: node.title, style: new TextStyle({ fontFamily: 'Arial', fontSize: 14, fontWeight: '600', fill: '#25314b' }) });
      title.position.set(14, 13); group.addChild(title);
      const kind = new Text({ text: node.kind.toUpperCase(), style: new TextStyle({ fontFamily: 'Arial', fontSize: 10, fill: '#77829a' }) });
      kind.position.set(14, 36); group.addChild(kind);
      if (node.text) {
        const content = new Text({ text: node.text.slice(0, 100), style: new TextStyle({ fontFamily: 'Arial', fontSize: 11, fill: '#5b6579', wordWrap: true, wordWrapWidth: node.width - 28 }) });
        content.position.set(14, 58); group.addChild(content);
      }
      if (node.assetIds.length) {
        const image = new Graphics().roundRect(14, 56, node.width - 28, 76, 8).fill(node.assetIds[0] === 'asset-sun' ? '#ffe4b0' : node.assetIds[0] === 'asset-violet' ? '#ded9ff' : node.assetIds[0] === 'asset-coral' ? '#ffd6cd' : '#d1eee4');
        group.addChild(image);
      }
      if (node.taskStatus) {
        const status = new Text({ text: 'Mock · ' + node.taskStatus, style: new TextStyle({ fontSize: 11, fill: '#476b54' }) });
        status.position.set(14, 105); group.addChild(status);
      }
      group.on('pointerdown', (event) => {
        const point = event.global;
        const worldX = (point.x - callbacks.current.viewport.x) / callbacks.current.viewport.zoom;
        const worldY = (point.y - callbacks.current.viewport.y) / callbacks.current.viewport.zoom;
        const additive = event.shiftKey;
        callbacks.current.onSelect(additive ? [...callbacks.current.selection.nodeIds, node.id] : [node.id]);
        const startX = point.x, startY = point.y;
        let previousDx = 0, previousDy = 0;
        const move = (moveEvent: { global: { x: number; y: number } }) => {
          const dx = (moveEvent.global.x - startX) / callbacks.current.viewport.zoom;
          const dy = (moveEvent.global.y - startY) / callbacks.current.viewport.zoom;
          callbacks.current.onMoveNodes([node.id], dx - previousDx, dy - previousDy);
          previousDx = dx; previousDy = dy;
        };
        const up = () => { app.stage.off('pointermove', move); app.stage.off('pointerup', up); app.stage.off('pointerupoutside', up); };
        app.stage.on('pointermove', move); app.stage.on('pointerup', up); app.stage.on('pointerupoutside', up);
        void worldX; void worldY;
      });
      layer.addChild(group);
      current.nodes.set(node.id, group);
    }
    callbacks.current.onReady({ renderedObjects: layer.children.length, renderer: 'PixiJS WebGL' });
  }, [ready, props.document, props.selection, props.viewport]);

  return <div className="engine-surface pixi-surface" ref={host} aria-label="PixiJS 自由画布"><div className="engine-help">拖动节点 · 滚轮缩放 · 空白处拖动平移由统一视口控制栏操作</div></div>;
}
