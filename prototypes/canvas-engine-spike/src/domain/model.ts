export const NODE_KINDS = ['group', 'text', 'image', 'reference', 'modelTask', 'output'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];
export type SceneKind = 'free' | 'relationship' | 'media-dense' | 'mixed';
export type TaskStatus = 'idle' | 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type PortDirection = 'input' | 'output';

export interface Port {
  id: 'in' | 'out';
  direction: PortDirection;
  dataType: 'content' | 'task-result';
}

export interface CanvasNode {
  id: string;
  kind: NodeKind;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  groupId?: string;
  text?: string;
  assetIds: string[];
  taskId?: string;
  taskStatus?: TaskStatus;
  ports: Port[];
}

export interface CanvasEdge {
  id: string;
  source: string;
  sourcePort: 'out';
  target: string;
  targetPort: 'in';
  relation: 'input' | 'result';
}

export interface CanvasViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface SelectionState {
  nodeIds: string[];
  edgeId: string | null;
}

export interface CanvasDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  seed: number;
  scene: SceneKind;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  viewport: CanvasViewport;
}

export interface ConnectionValidation {
  valid: boolean;
  reason: string;
}

export const ASSET_IDS = ['asset-mint', 'asset-sun', 'asset-violet', 'asset-coral'] as const;

export const ASSET_URLS: Record<(typeof ASSET_IDS)[number], string> = {
  'asset-mint': '/assets/swatch-mint.svg',
  'asset-sun': '/assets/swatch-sun.svg',
  'asset-violet': '/assets/swatch-violet.svg',
  'asset-coral': '/assets/swatch-coral.svg',
};

export function portsFor(kind: NodeKind): Port[] {
  if (kind === 'text' || kind === 'image' || kind === 'reference') {
    return [{ id: 'out', direction: 'output', dataType: 'content' }];
  }
  if (kind === 'modelTask') {
    return [
      { id: 'in', direction: 'input', dataType: 'content' },
      { id: 'out', direction: 'output', dataType: 'task-result' },
    ];
  }
  if (kind === 'output') {
    return [{ id: 'in', direction: 'input', dataType: 'task-result' }];
  }
  return [];
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function createNode(id: string, kind: NodeKind, groupIndex: number, slot: number, random: () => number): CanvasNode {
  const column = groupIndex % 6;
  const row = Math.floor(groupIndex / 6);
  const gx = column * 860;
  const gy = row * 640;
  const groupId = 'group-' + groupIndex;
  if (kind === 'group') {
    return {
      id,
      kind,
      title: '灵感组 ' + String(groupIndex + 1).padStart(2, '0'),
      x: gx,
      y: gy,
      width: 650,
      height: 570,
      zIndex: 0,
      assetIds: [],
      ports: [],
    };
  }
  const asset = ASSET_IDS[Math.floor(random() * ASSET_IDS.length)];
  const x = gx + 26 + (slot % 2) * 315 + (slot === 2 ? -14 : 0);
  const y = gy + 48 + Math.floor(slot / 2) * 165 + (slot === 4 ? -8 : 0);
  const base: CanvasNode = {
    id,
    kind,
    title: '',
    x,
    y,
    width: 278,
    height: 145,
    zIndex: 10 + slot,
    groupId,
    assetIds: [],
    ports: portsFor(kind),
  };
  if (kind === 'text') {
    base.title = '文本 / 提示词';
    base.text = '自由创作内容。此节点可以独立摆放，不需要连接到任何任务。\\n\\n固定种子素材编号 ' + id;
  } else if (kind === 'image') {
    base.title = '图片素材';
    base.assetIds = [asset];
  } else if (kind === 'reference') {
    base.title = '参考素材';
    base.assetIds = [asset, ASSET_IDS[(ASSET_IDS.indexOf(asset) + 1) % ASSET_IDS.length]];
  } else if (kind === 'modelTask') {
    base.title = 'Mock 生成任务';
    base.taskId = 'mock-task-' + id;
    base.taskStatus = (['idle', 'queued', 'running', 'succeeded', 'failed', 'cancelled'] as TaskStatus[])[Math.floor(random() * 6)];
  } else if (kind === 'output') {
    base.title = '输出 / 交付';
  }
  return base;
}

export function createFixture(count: number, scene: SceneKind, seed = 20261130): CanvasDocument {
  const random = seededRandom(seed);
  const nodes: CanvasNode[] = [];
  let index = 0;
  let groupIndex = 0;
  while (index < count) {
    nodes.push(createNode('group-' + groupIndex, 'group', groupIndex, 0, random));
    index += 1;
    const kinds: NodeKind[] = ['text', 'image', 'reference', 'modelTask', 'output'];
    for (let slot = 0; slot < kinds.length && index < count; slot += 1) {
      nodes.push(createNode('node-' + index, kinds[slot], groupIndex, slot, random));
      index += 1;
    }
    groupIndex += 1;
  }

  const byGroup = new Map<number, CanvasNode[]>();
  for (const node of nodes) {
    if (node.kind === 'group') continue;
    const groupIndexValue = Number(node.groupId?.replace('group-', '') ?? -1);
    const list = byGroup.get(groupIndexValue) ?? [];
    list.push(node);
    byGroup.set(groupIndexValue, list);
  }

  const edges: CanvasEdge[] = [];
  for (const [group, groupNodes] of byGroup.entries()) {
    const include =
      scene === 'relationship' ||
      (scene === 'mixed' && group % 3 === 0) ||
      (scene === 'media-dense' && group % 4 === 0);
    if (!include) continue;
    const find = (kind: NodeKind) => groupNodes.find((node) => node.kind === kind);
    const task = find('modelTask');
    const output = find('output');
    if (!task) continue;
    for (const kind of ['text', 'image', 'reference'] as NodeKind[]) {
      const source = find(kind);
      if (source) {
        edges.push({
          id: 'edge-' + source.id + '-' + task.id,
          source: source.id,
          sourcePort: 'out',
          target: task.id,
          targetPort: 'in',
          relation: 'input',
        });
      }
    }
    if (output) {
      edges.push({
        id: 'edge-' + task.id + '-' + output.id,
        source: task.id,
        sourcePort: 'out',
        target: output.id,
        targetPort: 'in',
        relation: 'result',
      });
    }
  }

  return {
    schemaVersion: 1,
    id: 'fixture-' + count + '-' + scene + '-' + seed,
    title: '混合型画布验证 / ' + count + ' 节点 / ' + scene,
    seed,
    scene,
    nodes,
    edges,
    viewport: { x: 150, y: 105, zoom: 0.82 },
  };
}

export function validateConnection(document: CanvasDocument, sourceId: string, targetId: string): ConnectionValidation {
  if (sourceId === targetId) return { valid: false, reason: '不能连接到自身' };
  const source = document.nodes.find((node) => node.id === sourceId);
  const target = document.nodes.find((node) => node.id === targetId);
  if (!source || !target) return { valid: false, reason: '源节点或目标节点不存在' };
  const compatible =
    (['text', 'image', 'reference'].includes(source.kind) && target.kind === 'modelTask') ||
    (source.kind === 'modelTask' && target.kind === 'output');
  if (!compatible) return { valid: false, reason: '端口类型不兼容；只允许素材输入任务或任务输出交付' };
  if (document.edges.some((edge) => edge.source === sourceId && edge.target === targetId)) {
    return { valid: false, reason: '重复连接' };
  }

  const adjacency = new Map<string, string[]>();
  for (const edge of document.edges) {
    const next = adjacency.get(edge.source) ?? [];
    next.push(edge.target);
    adjacency.set(edge.source, next);
  }
  const stack = [targetId];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const current = stack.pop() as string;
    if (current === sourceId) return { valid: false, reason: '连接会形成循环' };
    if (visited.has(current)) continue;
    visited.add(current);
    stack.push(...(adjacency.get(current) ?? []));
  }
  return { valid: true, reason: '允许连接' };
}

export function connectNodes(document: CanvasDocument, sourceId: string, targetId: string): CanvasDocument {
  const validation = validateConnection(document, sourceId, targetId);
  if (!validation.valid) throw new Error(validation.reason);
  const source = document.nodes.find((node) => node.id === sourceId);
  const target = document.nodes.find((node) => node.id === targetId);
  const relation = source?.kind === 'modelTask' ? 'result' : 'input';
  return {
    ...document,
    edges: [...document.edges, {
      id: 'edge-' + sourceId + '-' + targetId,
      source: sourceId,
      sourcePort: 'out',
      target: targetId,
      targetPort: 'in',
      relation,
    }],
  };
}

export function hashDocument(document: CanvasDocument): string {
  const text = JSON.stringify(document);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function nextTaskStatus(status: TaskStatus): TaskStatus {
  const next: Record<TaskStatus, TaskStatus> = {
    idle: 'queued',
    queued: 'running',
    running: 'succeeded',
    succeeded: 'idle',
    failed: 'queued',
    cancelled: 'queued',
  };
  return next[status];
}

export function getVisibleNodeCount(document: CanvasDocument, viewport: CanvasViewport, width: number, height: number): number {
  const left = -viewport.x / viewport.zoom;
  const top = -viewport.y / viewport.zoom;
  const right = (width - viewport.x) / viewport.zoom;
  const bottom = (height - viewport.y) / viewport.zoom;
  return document.nodes.filter((node) => (
    node.x < right &&
    node.x + node.width > left &&
    node.y < bottom &&
    node.y + node.height > top
  )).length;
}
