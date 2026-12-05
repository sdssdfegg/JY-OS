/**
 * B0 mock fixtures. ALL data is illustrative and explicitly marked __mock.
 * Never presented as real generation tasks, real assets, or real cost data.
 */
import type {
  CanvasDocument, ModelItem, ChannelItem, ChannelSelectionView,
  TaskView, ResultView, CostSummary
} from '../../contract/contracts';

export const MOCK_BADGE = '示例数据';

const svg = (bg: string, label: string, glyph: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" rx="10" fill="${bg}"/><text x="16" y="34" font-family="sans-serif" font-size="13" fill="#fff">${label}</text><text x="120" y="104" font-family="sans-serif" font-size="44" text-anchor="middle" fill="#fff">${glyph}</text></svg>`
  )}`;

export const MOCK_DOCUMENT: CanvasDocument & { __mock: true } = {
  __mock: true,
  viewport: { x: 40, y: 24, zoom: 1 },
  nodes: [
    { id: 'n-img-1', kind: 'image', assetId: 'asset_mock_1', title: '示例图片 · 产品主视觉', x: 80, y: 80, width: 240, height: 168, preview: svg('#3b5bdb', 'IMAGE / 示例', '▧'), status: 'succeeded', mockNote: 'Mock 素材' },
    { id: 'n-vid-1', kind: 'video', assetId: 'asset_mock_2', title: '示例视频 · 场景片段', x: 400, y: 80, width: 240, height: 168, preview: svg('#7048e8', 'VIDEO / 示例', '▶'), status: 'succeeded', mockNote: 'Mock 素材' },
    { id: 'n-txt-1', kind: 'text', title: '示例文字 · 创作 Brief', x: 80, y: 320, width: 240, height: 120, preview: svg('#0b7285', 'TEXT / 示例', 'T'), status: 'succeeded', mockNote: 'Mock 素材' },
    { id: 'n-ref-1', kind: 'reference', assetId: 'asset_mock_3', title: '示例参考 · 风格参考图', x: 400, y: 320, width: 240, height: 120, preview: svg('#c2255c', 'REFERENCE / 示例', '✦'), status: 'succeeded', mockNote: 'Mock 素材' },
    { id: 'n-res-1', kind: 'agentTask', resultAssetId: 'result_mock_1', title: '示例结果 · 待比较', x: 720, y: 200, width: 240, height: 168, preview: svg('#2b8a3e', 'RESULT / 示例', '✧'), status: 'succeeded', mockNote: 'Mock 结果（非真实生成）' }
  ],
  edges: [
    { id: 'e-1', fromNodeId: 'n-img-1', toNodeId: 'n-res-1', relation: 'inputRef' },
    { id: 'e-2', fromNodeId: 'n-ref-1', toNodeId: 'n-res-1', relation: 'derivedFrom' }
  ]
};

export const MOCK_MODELS: (ModelItem & { __mock: true })[] = [
  { __mock: true, id: 'mock-model-image', label: '示例图像模型', capability: ['image'] },
  { __mock: true, id: 'mock-model-video', label: '示例视频模型', capability: ['video'] }
];
export const MOCK_CHANNELS: (ChannelItem & { __mock: true })[] = [
  { __mock: true, id: 'mock-ch-official', modelId: 'mock-model-image', label: '示例 · 官方渠道', type: 'official' },
  { __mock: true, id: 'mock-ch-relay', modelId: 'mock-model-image', label: '示例 · 中转渠道', type: 'relay' }
];
export const MOCK_SELECTION: ChannelSelectionView & { __mock: true } = {
  __mock: true,
  selectionId: 'sel_mock_1',
  taskId: 'task_mock_1',
  modelId: 'mock-model-image',
  channelId: 'mock-ch-official',
  isInitial: true,
  locked: true,
  selectedBy: 'user'
};
export const MOCK_TASK: TaskView & { __mock: true } = {
  __mock: true,
  taskId: 'task_mock_1',
  type: 'mock.image.generate',
  status: 'succeeded',
  progress: 100,
  resultCount: 1,
  expectedCount: 1,
  retryCount: 0
};
export const MOCK_RESULTS: (ResultView & { __mock: true })[] = [
  { __mock: true, resultId: 'result_mock_1', taskId: 'task_mock_1', assetId: 'asset_mock_4', status: 'succeeded', preview: svg('#2b8a3e', 'RESULT / 示例', '✧'), note: 'Mock 结果 · 非真实生成' }
];
export const MOCK_COST: CostSummary = {
  __mock: true,
  total: 0,
  currency: '¥',
  tasks: 0,
  note: '示例数据：未接入真实计费，数值不代表真实消耗'
};
