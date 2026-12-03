import { useCallback, useEffect, useRef, useState } from 'react';
import { connectNodes, hashDocument, nextTaskStatus, type CanvasDocument, type CanvasNode, type CanvasViewport, type NodeKind, type SelectionState } from './model';
function readSnapshot(key: string): CanvasDocument | null {
  try {
    const raw = localStorage.getItem(key); if (!raw) return null;
    const value = JSON.parse(raw) as CanvasDocument;
    if (value.schemaVersion !== 1 || !Array.isArray(value.nodes) || !Array.isArray(value.edges) || !value.viewport) return null;
    return value;
  } catch { return null; }
}
export const ACTIVE_DOCUMENT_KEY = 'jyos-canvas-spike:active-document';
export function snapshotKey(id: string): string { return 'jyos-canvas-spike:snapshot:' + id; }
export function readActiveDocument(): CanvasDocument | null {
  try {
    const activeId = localStorage.getItem(ACTIVE_DOCUMENT_KEY);
    return activeId ? readSnapshot(snapshotKey(activeId)) : null;
  } catch { return null; }
}
export function useCanvasStore(initial: CanvasDocument) {
  const [document, setDocumentState] = useState(() => typeof localStorage === 'undefined' ? initial : readSnapshot(snapshotKey(initial.id)) ?? initial);
  const documentRef = useRef(document), past = useRef<CanvasDocument[]>([]), future = useRef<CanvasDocument[]>([]);
  const gestureStart = useRef<CanvasDocument | null>(null);
  // Exact document instance whose auto-save must be skipped (fixture reload).
  // Using the instance — not a boolean — prevents another document change from
  // consuming the skip flag and keeps the user's snapshot available for restore.
  const skipAutoSaveFor = useRef<CanvasDocument | null>(null);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [selection, setSelection] = useState<SelectionState>({ nodeIds: [], edgeId: null });
  const publish = useCallback((next: CanvasDocument) => { documentRef.current = next; setDocumentState(next); }, []);
  const syncHistory = useCallback(() => setHistoryRevision((value) => value + 1), []);
  const commit = useCallback((mutate: (current: CanvasDocument) => CanvasDocument) => {
    const current = documentRef.current, next = mutate(current); if (next === current) return;
    past.current.push(current); if (past.current.length > 120) past.current.shift(); future.current = [];
    publish(next); syncHistory();
  }, [publish, syncHistory]);
  const commitOrGesture = useCallback((mutate: (current: CanvasDocument) => CanvasDocument) => {
    const current = documentRef.current, next = mutate(current); if (next === current) return;
    if (gestureStart.current) publish(next); else commit(() => next);
  }, [commit, publish]);
  /**
   * Replace the whole document. `persist` controls whether the new document is written
   * to localStorage immediately (synchronously). Import, restore and document-ID
   * switching MUST persist synchronously so the snapshot can never lag behind the
   * in-memory document; a fixture reload passes false to preserve the user's snapshot.
   */
  const replace = useCallback((next: CanvasDocument, persist = true) => {
    past.current = []; future.current = []; gestureStart.current = null; publish(next);
    setSelection({ nodeIds: [], edgeId: null }); syncHistory();
    if (persist) {
      try {
        localStorage.setItem(snapshotKey(next.id), JSON.stringify(next));
        localStorage.setItem(ACTIVE_DOCUMENT_KEY, next.id);
      } catch { /* Quota errors are reported by the runner. */ }
    } else {
      skipAutoSaveFor.current = next;
    }
  }, [publish, syncHistory]);
  const beginGesture = useCallback(() => { if (!gestureStart.current) gestureStart.current = documentRef.current; }, []);
  const endGesture = useCallback(() => {
    const before = gestureStart.current; if (!before) return; gestureStart.current = null;
    if (hashDocument(before) !== hashDocument(documentRef.current)) {
      past.current.push(before); if (past.current.length > 120) past.current.shift(); future.current = []; syncHistory();
    }
  }, [syncHistory]);
  const moveNodes = useCallback((ids: string[], dx: number, dy: number) => {
    if (!ids.length || (!dx && !dy)) return; const selected = new Set(ids);
    commitOrGesture((current) => ({ ...current, nodes: current.nodes.map((node) => selected.has(node.id) ? { ...node, x: node.x + dx, y: node.y + dy } : node) }));
  }, [commitOrGesture]);
  const resizeNode = useCallback((id: string, width: number, height: number) => commitOrGesture((current) => ({
    ...current, nodes: current.nodes.map((node) => node.id === id ? { ...node, width: Math.max(180, width), height: Math.max(110, height) } : node),
  })), [commitOrGesture]);
  const editText = useCallback((id: string, text: string) => commitOrGesture((current) => ({
    ...current, nodes: current.nodes.map((node) => node.id === id ? { ...node, text } : node),
  })), [commitOrGesture]);
  const addNode = useCallback((kind: NodeKind) => {
    const current = documentRef.current, userCount = current.nodes.filter((node) => node.id.startsWith('user-')).length;
    const id = 'user-' + Date.now() + '-' + userCount;
    const ports = kind === 'text' || kind === 'image' || kind === 'reference'
      ? [{ id: 'out' as const, direction: 'output' as const, dataType: 'content' as const }]
      : kind === 'modelTask'
        ? [{ id: 'in' as const, direction: 'input' as const, dataType: 'content' as const }, { id: 'out' as const, direction: 'output' as const, dataType: 'task-result' as const }]
        : kind === 'output' ? [{ id: 'in' as const, direction: 'input' as const, dataType: 'task-result' as const }] : [];
    const node: CanvasNode = {
      id, kind, title: kind === 'text' ? '新文本' : '新建 ' + kind,
      x: -current.viewport.x / current.viewport.zoom + 260 + (userCount % 3) * 360, y: -current.viewport.y / current.viewport.zoom + 190 + Math.floor(userCount / 3) * 200,
      width: 300, height: 158, zIndex: Date.now(), assetIds: kind === 'image' || kind === 'reference' ? ['asset-mint'] : [],
      taskId: kind === 'modelTask' ? 'mock-' + id : undefined, taskStatus: kind === 'modelTask' ? 'idle' : undefined, ports,
    };
    if (kind === 'text') node.text = '输入文本内容';
    commit((doc) => ({ ...doc, nodes: [...doc.nodes, node] })); setSelection({ nodeIds: [id], edgeId: null });
  }, [commit]);
  const deleteNodes = useCallback((ids: string[]) => {
    if (!ids.length || !ids.some((id) => documentRef.current.nodes.some((node) => node.id === id))) return;
    const removed = new Set(ids);
    commit((doc) => ({ ...doc, nodes: doc.nodes.filter((node) => !removed.has(node.id)), edges: doc.edges.filter((edge) => !removed.has(edge.source) && !removed.has(edge.target)) }));
    setSelection((old) => ({ nodeIds: old.nodeIds.filter((id) => !removed.has(id)), edgeId: null }));
  }, [commit]);
  const deleteSelected = useCallback(() => deleteNodes(selection.nodeIds), [deleteNodes, selection.nodeIds]);
  const connect = useCallback((source: string, target: string) => commit((doc) => connectNodes(doc, source, target)), [commit]);
  const deleteEdge = useCallback((id: string) => commit((doc) => ({ ...doc, edges: doc.edges.filter((edge) => edge.id !== id) })), [commit]);
  const runTask = useCallback((id: string) => commit((doc) => ({ ...doc, nodes: doc.nodes.map((node) => node.id === id && node.taskStatus ? { ...node, taskStatus: nextTaskStatus(node.taskStatus) } : node) })), [commit]);
  const setViewport = useCallback((viewport: CanvasViewport) => publish({ ...documentRef.current, viewport: { ...viewport, zoom: Math.max(.15, Math.min(2.5, viewport.zoom)) } }), [publish]);
  const undo = useCallback(() => {
    const previous = past.current.pop(); if (!previous) return;
    future.current.push(documentRef.current); gestureStart.current = null; publish(previous); syncHistory();
  }, [publish, syncHistory]);
  const redo = useCallback(() => {
    const next = future.current.pop(); if (!next) return;
    past.current.push(documentRef.current); gestureStart.current = null; publish(next); syncHistory();
  }, [publish, syncHistory]);
  useEffect(() => { if (documentRef.current.id !== initial.id) replace(readSnapshot(snapshotKey(initial.id)) ?? initial); }, [initial.id, initial, replace]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (skipAutoSaveFor.current === document) { skipAutoSaveFor.current = null; return; }
      try {
        localStorage.setItem(snapshotKey(document.id), JSON.stringify(document));
        localStorage.setItem(ACTIVE_DOCUMENT_KEY, document.id);
      } catch { /* Quota errors are reported by the runner. */ }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [document]);
  return { document, selection, setSelection, beginGesture, endGesture, moveNodes, resizeNode, addNode, deleteNodes, deleteSelected, connect, deleteEdge, editText, runTask, setViewport, undo, redo, replace, canUndo: past.current.length > 0, canRedo: future.current.length > 0, historyRevision, hash: hashDocument(document) };
}
export interface PerformanceSamples {
  frameIntervalsMs: number[];
  interactionNextFrameMs: number[];
  /** Monotonic counters: a sample's identity is its sequence number, never the array index. */
  frameSequence: number;
  interactionSequence: number;
}
export function useFrameMetrics(resetKey: string) {
  const frames = useRef<number[]>([]), interactions = useRef<number[]>([]);
  const frameSequence = useRef(0), interactionSequence = useRef(0);
  const [summary, setSummary] = useState({ frameP50: 0, frameP95: 0, longFrames: 0, sampleCount: 0, interactionP95: 0 });
  const getSamples = useCallback((): PerformanceSamples => ({
    frameIntervalsMs: [...frames.current],
    interactionNextFrameMs: [...interactions.current],
    frameSequence: frameSequence.current,
    interactionSequence: interactionSequence.current,
  }), []);
  useEffect(() => {
    frames.current = [];
    interactions.current = [];
    frameSequence.current = 0;
    interactionSequence.current = 0;
    setSummary({ frameP50: 0, frameP95: 0, longFrames: 0, sampleCount: 0, interactionP95: 0 });
    let frame = 0, previous = performance.now();
    const tick = () => {
      const now = performance.now(); frames.current.push(now - previous); previous = now; frameSequence.current += 1;
      // Keep enough history for a full 30-sample window even at 60fps (~2s each).
      if (frames.current.length > 6000) frames.current.shift();
      frame = requestAnimationFrame(tick);
    };
    const capture = () => {
      const start = performance.now();
      requestAnimationFrame(() => {
        interactions.current.push(performance.now() - start); interactionSequence.current += 1;
        if (interactions.current.length > 5000) interactions.current.shift();
      });
    };
    const refresh = () => {
      const sorted = [...frames.current].sort((a, b) => a - b), input = [...interactions.current].sort((a, b) => a - b);
      const percentile = (values: number[], ratio: number) => values.length ? values[Math.min(values.length - 1, Math.floor((values.length - 1) * ratio))] : 0;
      setSummary({ frameP50: percentile(sorted, .5), frameP95: percentile(sorted, .95), longFrames: frames.current.filter((value) => value > 33.3).length, sampleCount: frames.current.length, interactionP95: percentile(input, .95) });
    };
    frame = requestAnimationFrame(tick); const timer = window.setInterval(refresh, 1000);
    document.addEventListener('pointerdown', capture, true); document.addEventListener('keydown', capture, true);
    return () => { cancelAnimationFrame(frame); clearInterval(timer); document.removeEventListener('pointerdown', capture, true); document.removeEventListener('keydown', capture, true); };
  }, [resetKey]);
  return { ...summary, getSamples };
}
export function exportDocument(document: CanvasDocument) {
  const blob = new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), anchor = window.document.createElement('a');
  anchor.href = url; anchor.download = document.id + '.json'; anchor.click(); URL.revokeObjectURL(url);
}
