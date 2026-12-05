/**
 * B0 Mock CanvasEngineAdapter — a neutral, engine-agnostic in-memory boundary.
 * This is NOT a canvas engine and NOT a production engine decision. It exists so
 * B0 UI talks only to a neutral command/event surface; a real adapter (React Flow
 * candidate) can replace it in B1+ without changing page components.
 */
import type { CanvasEngineAdapter, CanvasDocument } from '../contract/contracts';
import { MOCK_DOCUMENT } from '../data/mock/fixtures';

type Listener = (event: { type: 'selection' | 'document' | 'viewport'; payload?: unknown }) => void;

export class MockCanvasEngineAdapter implements CanvasEngineAdapter {
  private doc: CanvasDocument;
  private selection: string[] = [];
  private listeners = new Set<Listener>();

  constructor(initial: CanvasDocument = MOCK_DOCUMENT) {
    // strip __mock marker from document shape at the boundary but keep node mockNote
    this.doc = { nodes: initial.nodes.map(n => ({ ...n })), edges: initial.edges.map(e => ({ ...e })), viewport: { ...initial.viewport } };
  }

  getDocument(): CanvasDocument { return this.doc; }

  setSelection(nodeIds: string[]): void {
    this.selection = nodeIds.filter(id => this.doc.nodes.some(n => n.id === id));
    this.emit({ type: 'selection', payload: [...this.selection] });
  }
  getSelection(): string[] { return [...this.selection]; }

  /** B0 node move: neutral command used by the demo grid; no engine objects involved. */
  moveNode(nodeId: string, dx: number, dy: number): void {
    const n = this.doc.nodes.find(x => x.id === nodeId);
    if (!n) return;
    n.x += dx; n.y += dy;
    this.emit({ type: 'document', payload: undefined });
  }

  applyTidy(doc: CanvasDocument): CanvasDocument {
    this.doc = { nodes: doc.nodes.map(n => ({ ...n })), edges: doc.edges.map(e => ({ ...e })), viewport: { ...doc.viewport } };
    this.emit({ type: 'document', payload: undefined });
    return this.getDocument();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private emit(event: { type: 'selection' | 'document' | 'viewport'; payload?: unknown }): void {
    this.listeners.forEach(l => l(event));
  }
}
