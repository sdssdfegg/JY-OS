/**
 * PHASE-1A B0 command/engine contracts.
 * Renderer declares capabilities only; no execution rights. Mock and future
 * IPC implementations share these types so UI never depends on the data source.
 * Not a business rule source — see V1.1.3 frozen docs.
 */

export const MOCK_FLAG = '__mock' as const;

export interface MockMarked {
  __mock: true;
}

export type CanvasNodeKind = 'image' | 'video' | 'text' | 'reference' | 'group' | 'agentTask';

/** Neutral canvas document — engine-agnostic; never stores React Flow/Pixi objects. */
export interface CanvasViewport { x: number; y: number; zoom: number }
export interface CanvasNode {
  id: string;
  kind: CanvasNodeKind;
  assetId?: string;
  resultAssetId?: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  preview?: string;       // data URI / inline svg for Mock; fileRef for real Asset later
  status?: 'pending' | 'succeeded' | 'failed' | 'cancelled';
  mockNote?: string;
}
export interface CanvasEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  relation: 'inputRef' | 'derivedFrom'; // optional reference expression only, no workflow execution
}
export interface CanvasDocument {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  viewport: CanvasViewport;
}

export interface ModelItem { id: string; label: string; capability: string[] }
export interface ChannelItem { id: string; modelId: string; label: string; type: 'official' | 'relay' }
export interface ChannelSelectionView {
  selectionId: string;
  taskId?: string;
  modelId: string;
  channelId: string;
  isInitial: boolean;
  locked: boolean;
  selectedBy: 'user' | 'agent';
}
export interface TaskView {
  taskId: string;
  type: string;
  status: string;
  progress: number;
  resultCount: number;
  expectedCount: number;
  retryCount: number;
}
export interface ResultView {
  resultId: string;
  taskId: string;
  assetId: string;
  status: 'pending' | 'succeeded' | 'failed' | 'cancelled';
  preview?: string;
  note?: string;
}
export interface AgentContext {
  selectedNodeId?: string;
  selectedAssetId?: string;
  selectedTitle?: string;
  selectionSnapshot?: ChannelSelectionView;
}
export interface AgentReply { id: string; text: string; __mock?: true }
export interface CostSummary { total: number; currency: string; tasks: number; note: string; __mock?: true }

/** Capability declaration + parameter types. Actual execution stays in Main/Worker later. */
export interface CommandExecutor {
  listModels(): Promise<ModelItem[]>;
  listChannels(modelId: string): Promise<ChannelItem[]>;
  selectChannel(req: { modelId: string; channelId: string }): Promise<ChannelSelectionView>;
  submitCreation(req: { nodeIds: string[]; prompt: string }): Promise<TaskView>;
  getTask(taskId: string): Promise<TaskView | undefined>;
  listResults(taskId: string): Promise<ResultView[]>;
  retryResult(resultId: string): Promise<ResultView>;
  agentChat(req: { message: string; context: AgentContext }): Promise<AgentReply>;
  tidyCanvas(doc: CanvasDocument): Promise<CanvasDocument>;
  getCostSummary(): Promise<CostSummary>;
}

/** Engine boundary: the canvas UI talks only through this neutral command/event surface. */
export interface CanvasEngineAdapter {
  getDocument(): CanvasDocument;
  setSelection(nodeIds: string[]): void;
  getSelection(): string[];
  applyTidy(doc: CanvasDocument): CanvasDocument;
  subscribe(listener: (event: { type: 'selection' | 'document' | 'viewport'; payload?: unknown }) => void): () => void;
}
