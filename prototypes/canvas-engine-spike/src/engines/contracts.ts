import type { CanvasDocument, CanvasViewport, NodeKind, SelectionState } from '../domain/model';

export interface EngineProps {
  document: CanvasDocument;
  selection: SelectionState;
  viewport: CanvasViewport;
  onSelect: (nodeIds: string[]) => void;
  onSelectEdge: (edgeId: string | null) => void;
  onMoveNodes: (nodeIds: string[], dx: number, dy: number) => void;
  onResizeNode: (nodeId: string, width: number, height: number) => void;
  onViewportChange: (viewport: CanvasViewport) => void;
  onConnect: (sourceId: string, targetId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onReady: (details: { renderedObjects: number; renderer: string }) => void;
}

export interface EngineHostProps extends EngineProps {
  engine: 'xyflow' | 'pixi' | 'hybrid';
}

export type { NodeKind };
