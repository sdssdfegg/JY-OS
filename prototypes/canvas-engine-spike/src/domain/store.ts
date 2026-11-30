import { useCallback, useEffect, useRef, useState } from 'react';
import { connectNodes, createFixture, hashDocument, nextTaskStatus, type CanvasDocument, type CanvasNode, type CanvasViewport, type SceneKind, type SelectionState } from './model';

export function useCanvasStore(initial: CanvasDocument) {
  const [document, setDocument] = useState(initial);
  const [selection, setSelection] = useState<SelectionState>({ nodeIds: [], edgeId: null });
  const history = useRef<CanvasDocument[]>([]);
  const future = useRef<CanvasDocument[]>([]);
  const commit = useCallback((next: CanvasDocument) => {
    history.current.push(document);
    if (history.current.length > 80) history.current.shift();
    future.current = [];
    setDocument(next);
  }, [document]);
  const moveNodes = useCallback((ids: string[], dx: number, dy: number) => {
    if (!ids.length || (!dx && !dy)) return;
    const selected = new Set(ids);
    commit({ ...document, nodes: document.nodes.map((node) => selected.has(node.id) ? { ...node, x: node.x + dx, y: node.y + dy } : node) });
  }, [commit, document]);
  const addNode = useCallback((kind: CanvasNode['kind']) => {
    const id = 'user-' + Date.now();
    const node: CanvasNode = { id, kind, title: kind === 'text' ? '新文本' : '新建 ' + kind, x: -document.viewport.x / document.viewport.zoom + 260, y: -document.viewport.y / document.viewport.zoom + 180, width: 278, height: 145, zIndex: Date.now(), assetIds: kind === 'image' || kind === 'reference' ? ['asset-mint'] : [], taskId: kind === 'modelTask' ? 'mock-' + id : undefined, taskStatus: kind === 'modelTask' ? 'idle' : undefined, ports: kind === 'text' || kind === 'image' || kind === 'reference' ? [{ id: 'out', direction: 'output', dataType: 'content' }] : kind === 'modelTask' ? [{ id: 'in', direction: 'input', dataType: 'content' }, { id: 'out', direction: 'output', dataType: 'task-result' }] : kind === 'output' ? [{ id: 'in', direction: 'input', dataType: 'task-result' }] : [] };
    commit({ ...document, nodes: [...document.nodes, node] });
    setSelection({ nodeIds: [id], edgeId: null });
  }, [commit, document]);
  const deleteSelected = useCallback(() => {
    if (!selection.nodeIds.length) return;
    const ids = new Set(selection.nodeIds);
    commit({ ...document, nodes: document.nodes.filter((node) => !ids.has(node.id)), edges: document.edges.filter((edge) => !ids.has(edge.source) && !ids.has(edge.target)) });
    setSelection({ nodeIds: [], edgeId: null });
  }, [commit, document, selection]);
  const connect = useCallback((source: string, target: string) => commit(connectNodes(document, source, target)), [commit, document]);
  const undo = useCallback(() => {
    const previous = history.current.pop();
    if (previous) { future.current.push(document); setDocument(previous); }
  }, [document]);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (next) { history.current.push(document); setDocument(next); }
  }, [document]);
  const runTask = useCallback((id: string) => commit({ ...document, nodes: document.nodes.map((node) => node.id === id && node.taskStatus ? { ...node, taskStatus: nextTaskStatus(node.taskStatus) } : node) }), [commit, document]);
  const replace = useCallback((next: CanvasDocument) => { history.current = []; future.current = []; setDocument(next); setSelection({ nodeIds: [], edgeId: null }); }, []);
  return { document, setDocument, selection, setSelection, moveNodes, addNode, deleteSelected, connect, undo, redo, runTask, replace, canUndo: history.current.length > 0, canRedo: future.current.length > 0, hash: hashDocument(document) };
}

export function usePersistedFixture(count: number, scene: SceneKind, seed: number) {
  const key = 'jyos-canvas-spike:' + count + ':' + scene + ':' + seed;
  const [fixture] = useState(() => {
    try { const raw = localStorage.getItem(key); if (raw) return JSON.parse(raw) as CanvasDocument; } catch { /* invalid local snapshot: use fixture */ }
    return createFixture(count, scene, seed);
  });
  return { fixture, key };
}

export function useDebouncedSave(document: CanvasDocument, key: string) {
  useEffect(() => {
    const handle = window.setTimeout(() => {
      try { localStorage.setItem(key, JSON.stringify(document)); } catch { /* quota is reported in UI */ }
    }, 400);
    return () => window.clearTimeout(handle);
  }, [document, key]);
}

export function usePerformanceSampler(document: CanvasDocument, renderer: string, renderedObjects: number) {
  const [samples, setSamples] = useState<number[]>([]);
  const last = useRef(performance.now());
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const now = performance.now();
      const dt = now - last.current;
      last.current = now;
      setSamples((current) => [...current.slice(-239), dt]);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [renderer]);
  const sorted = [...samples].sort((a, b) => a - b);
  const percentile = (p: number) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))] : null;
  return { samples, frameP50: percentile(.5), frameP95: percentile(.95), longFrames: samples.filter((n) => n > 33.3).length, renderedObjects, nodeCount: document.nodes.length };
}

export function exportDocument(document: CanvasDocument) {
  const blob = new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = window.document.createElement('a');
  a.href = url; a.download = document.id + '.json'; a.click();
  URL.revokeObjectURL(url);
}
