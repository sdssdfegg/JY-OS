export const NODE_KINDS = ['group', 'text', 'image', 'reference', 'modelTask', 'output'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];
export type SceneKind = 'free' | 'relationship' | 'media-dense' | 'mixed';
export type TaskStatus = 'idle' | 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type PortDirection = 'input' | 'output';
export interface Port { id: 'in' | 'out'; direction: PortDirection; dataType: 'content' | 'task-result' }
export interface CanvasNode {
  id: string; kind: NodeKind; title: string; x: number; y: number; width: number; height: number; zIndex: number;
  groupId?: string; text?: string; assetIds: string[]; taskId?: string; taskStatus?: TaskStatus; ports: Port[];
}
export interface CanvasEdge { id: string; source: string; sourcePort: 'out'; target: string; targetPort: 'in'; relation: 'input' | 'result' }
export interface CanvasViewport { x: number; y: number; zoom: number }
export interface SelectionState { nodeIds: string[]; edgeId: string | null }
export interface CanvasDocument { schemaVersion: 1; id: string; title: string; seed: number; scene: SceneKind; nodes: CanvasNode[]; edges: CanvasEdge[]; viewport: CanvasViewport }
export interface ConnectionValidation { valid: boolean; reason: string }
export const ASSET_IDS = ['asset-mint', 'asset-sun', 'asset-violet', 'asset-coral'] as const;
export const ASSET_URLS: Record<(typeof ASSET_IDS)[number], string> = {
  'asset-mint': '/assets/swatch-mint.svg', 'asset-sun': '/assets/swatch-sun.svg',
  'asset-violet': '/assets/swatch-violet.svg', 'asset-coral': '/assets/swatch-coral.svg',
};
const RATIOS: Record<SceneKind, Record<NodeKind, number>> = {
  free: { group: .08, text: .20, image: .20, reference: .16, modelTask: .18, output: .18 },
  relationship: { group: .08, text: .15, image: .15, reference: .12, modelTask: .25, output: .25 },
  'media-dense': { group: .08, text: .10, image: .35, reference: .25, modelTask: .12, output: .10 },
  mixed: { group: .08, text: .18, image: .20, reference: .16, modelTask: .19, output: .19 },
};
const CHILD_ORDER: NodeKind[] = ['text', 'image', 'reference', 'modelTask', 'output'];
function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 0x1_0000_0000; };
}
function exactCounts(count: number, scene: SceneKind): Record<NodeKind, number> {
  const entries = NODE_KINDS.map((kind) => ({ kind, raw: count * RATIOS[scene][kind] }));
  const result = Object.fromEntries(entries.map(({ kind, raw }) => [kind, Math.floor(raw)])) as Record<NodeKind, number>;
  const remainder = count - Object.values(result).reduce((sum, value) => sum + value, 0);
  entries.sort((a, b) => (b.raw - Math.floor(b.raw)) - (a.raw - Math.floor(a.raw)));
  for (let i = 0; i < remainder; i += 1) result[entries[i].kind] += 1;
  return result;
}
export function getFixtureCounts(count: number, scene: SceneKind): Record<NodeKind, number> { return exactCounts(count, scene); }
export function portsFor(kind: NodeKind): Port[] {
  if (kind === 'text' || kind === 'image' || kind === 'reference') return [{ id: 'out', direction: 'output', dataType: 'content' }];
  if (kind === 'modelTask') return [{ id: 'in', direction: 'input', dataType: 'content' }, { id: 'out', direction: 'output', dataType: 'task-result' }];
  if (kind === 'output') return [{ id: 'in', direction: 'input', dataType: 'task-result' }];
  return [];
}
export function createFixture(count: number, scene: SceneKind, seed = 20261130): CanvasDocument {
  const random = randomFrom(seed), counts = exactCounts(count, scene), groupCount = counts.group;
  const groups: CanvasNode[] = [];
  for (let i = 0; i < groupCount; i += 1) groups.push({
    id: 'group-' + i, kind: 'group', title: '灵感组 ' + String(i + 1).padStart(2, '0'),
    x: (i % 4) * 1180, y: Math.floor(i / 4) * 1020, width: 1080, height: 900,
    zIndex: 0, assetIds: [], ports: [],
  });
  const fill = Array.from({ length: groupCount }, () => 0), children: CanvasNode[] = [];
  for (const kind of CHILD_ORDER) {
    for (let i = 0; i < counts[kind]; i += 1) {
      const groupIndex = groupCount ? i % groupCount : 0;
      const group = groups[groupIndex];
      const slot = fill[groupIndex] ?? 0;
      fill[groupIndex] = slot + 1;
      const assetId = ASSET_IDS[Math.floor(random() * ASSET_IDS.length)];
      const id = kind + '-' + i;
      const node: CanvasNode = {
        id, kind,
        title: kind === 'text' ? '文本 / 提示词' : kind === 'image' ? '图片素材' : kind === 'reference' ? '参考素材' : kind === 'modelTask' ? 'Mock 生成任务' : '输出 / 交付',
        x: (group?.x ?? 0) + 26 + (slot % 3) * 340 + (random() - .5) * 12,
        y: (group?.y ?? 0) + 72 + Math.floor(slot / 3) * 175 + (random() - .5) * 10,
        width: 300, height: kind === 'text' ? 170 : 158, zIndex: 10 + slot, groupId: group?.id,
        assetIds: kind === 'image' ? [assetId] : kind === 'reference' ? [assetId, ASSET_IDS[(ASSET_IDS.indexOf(assetId) + 1) % ASSET_IDS.length]] : [],
        ports: portsFor(kind),
      };
      if (kind === 'text') node.text = '自由创作内容。此节点可以独立存在，不需要连接到任何任务。\n\nFixture 节点：' + id;
      if (kind === 'modelTask') {
        node.taskId = 'mock-task-' + id;
        node.taskStatus = (['idle', 'queued', 'running', 'succeeded', 'failed', 'cancelled'] as TaskStatus[])[Math.floor(random() * 6)];
      }
      children.push(node);
    }
  }
  const nodes = [...groups, ...children], edges: CanvasEdge[] = [];
  if (scene !== 'free') {
    for (let groupIndex = 0; groupIndex < groupCount; groupIndex += 1) {
      const include = scene === 'relationship' || (scene === 'mixed' && groupIndex % 2 === 0) || (scene === 'media-dense' && groupIndex % 3 === 0);
      if (!include) continue;
      const groupNodes = children.filter((node) => node.groupId === 'group-' + groupIndex);
      const task = groupNodes.find((node) => node.kind === 'modelTask');
      const output = groupNodes.find((node) => node.kind === 'output');
      if (!task) continue;
      for (const kind of ['text', 'image', 'reference'] as NodeKind[]) {
        const source = groupNodes.find((node) => node.kind === kind);
        if (source) edges.push({ id: 'edge-' + source.id + '-' + task.id, source: source.id, sourcePort: 'out', target: task.id, targetPort: 'in', relation: 'input' });
      }
      if (output) edges.push({ id: 'edge-' + task.id + '-' + output.id, source: task.id, sourcePort: 'out', target: output.id, targetPort: 'in', relation: 'result' });
    }
  }
  return { schemaVersion: 1, id: 'fixture-' + count + '-' + scene + '-' + seed, title: '混合型画布验证 / ' + count + ' 节点 / ' + scene, seed, scene, nodes, edges, viewport: { x: 135, y: 105, zoom: .78 } };
}
function createsCycle(edges: CanvasEdge[], sourceId: string, targetId: string): boolean {
  const next = new Map<string, string[]>();
  for (const edge of edges) { const list = next.get(edge.source) ?? []; list.push(edge.target); next.set(edge.source, list); }
  const stack = [targetId], visited = new Set<string>();
  while (stack.length) {
    const id = stack.pop() as string;
    if (id === sourceId) return true;
    if (visited.has(id)) continue;
    visited.add(id); stack.push(...(next.get(id) ?? []));
  }
  return false;
}
export function validateConnection(document: CanvasDocument, sourceId: string, targetId: string): ConnectionValidation {
  if (sourceId === targetId) return { valid: false, reason: '不能连接到自身' };
  const source = document.nodes.find((node) => node.id === sourceId), target = document.nodes.find((node) => node.id === targetId);
  if (!source || !target) return { valid: false, reason: '源节点或目标节点不存在' };
  const out = source.ports.find((port) => port.id === 'out' && port.direction === 'output');
  const input = target.ports.find((port) => port.id === 'in' && port.direction === 'input');
  if (!out || !input || out.dataType !== input.dataType) return { valid: false, reason: '端口类型不兼容' };
  if (document.edges.some((edge) => edge.source === sourceId && edge.target === targetId)) return { valid: false, reason: '重复连接' };
  if (createsCycle(document.edges, sourceId, targetId)) return { valid: false, reason: '连接会形成循环' };
  return { valid: true, reason: '允许连接' };
}
export function connectNodes(document: CanvasDocument, sourceId: string, targetId: string): CanvasDocument {
  const check = validateConnection(document, sourceId, targetId);
  if (!check.valid) throw new Error(check.reason);
  const source = document.nodes.find((node) => node.id === sourceId)!;
  return { ...document, edges: [...document.edges, { id: 'edge-' + sourceId + '-' + targetId, source: sourceId, sourcePort: 'out', target: targetId, targetPort: 'in', relation: source.kind === 'modelTask' ? 'result' : 'input' }] };
}
export function hashDocument(document: CanvasDocument): string {
  const text = JSON.stringify(document); let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 0x01000193); }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
export function nextTaskStatus(status: TaskStatus): TaskStatus {
  const next: Record<TaskStatus, TaskStatus> = { idle: 'queued', queued: 'running', running: 'succeeded', succeeded: 'failed', failed: 'cancelled', cancelled: 'idle' };
  return next[status];
}
export function getVisibleNodeCount(document: CanvasDocument, viewport: CanvasViewport, width: number, height: number): number {
  const left = -viewport.x / viewport.zoom, top = -viewport.y / viewport.zoom, right = (width - viewport.x) / viewport.zoom, bottom = (height - viewport.y) / viewport.zoom;
  return document.nodes.filter((node) => node.x < right && node.x + node.width > left && node.y < bottom && node.y + node.height > top).length;
}
