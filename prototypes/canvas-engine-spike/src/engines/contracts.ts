import type { CanvasDocument, CanvasViewport, SelectionState } from '../domain/model';
export interface EngineProps {
  document: CanvasDocument; selection: SelectionState; viewport: CanvasViewport;
  onSelect: (nodeIds: string[]) => void; onSelectEdge: (edgeId: string | null) => void;
  onBeginGesture: () => void; onEndGesture: () => void;
  onMoveNodes: (nodeIds: string[], dx: number, dy: number) => void;
  onResizeNode: (nodeId: string, width: number, height: number) => void;
  onViewportChange: (viewport: CanvasViewport) => void;
  onConnect: (sourceId: string, targetId: string) => void;
  onDeleteEdge: (edgeId: string) => void; onDeleteNodes: (nodeIds: string[]) => void;
  onEditText: (id: string, text: string) => void; onTask: (id: string) => void;
  onReady: (details: { renderedObjects: number; renderer: string }) => void;
}
