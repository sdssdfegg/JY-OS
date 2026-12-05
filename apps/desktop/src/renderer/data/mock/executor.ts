/**
 * B0 Mock CommandExecutor — the ONLY data source used by the B0 canvas page.
 * Fully isolated behind CommandExecutor; future IPC executor can replace it
 * without touching UI components. All results carry __mock/示例 markers.
 */
import type {
  CommandExecutor, ModelItem, ChannelItem, ChannelSelectionView, TaskView,
  ResultView, AgentReply, CanvasDocument, CostSummary, AgentContext
} from '../../contract/contracts';
import {
  MOCK_MODELS, MOCK_CHANNELS, MOCK_SELECTION, MOCK_TASK, MOCK_RESULTS, MOCK_COST
} from './fixtures';

export class MockCommandExecutor implements CommandExecutor {
  async listModels(): Promise<ModelItem[]> { return MOCK_MODELS; }
  async listChannels(modelId: string): Promise<ChannelItem[]> {
    return MOCK_CHANNELS.filter(c => c.modelId === modelId);
  }
  async selectChannel(req: { modelId: string; channelId: string }): Promise<ChannelSelectionView> {
    return {
      ...MOCK_SELECTION,
      selectionId: 'sel_mock_user',
      modelId: req.modelId,
      channelId: req.channelId,
      isInitial: false,
      selectedBy: 'user'
    } as ChannelSelectionView & { __mock: true };
  }
  async submitCreation(req: { nodeIds: string[]; prompt: string }): Promise<TaskView> {
    return { ...MOCK_TASK, taskId: 'task_mock_new', expectedCount: req.nodeIds.length || 1, status: 'queued', progress: 0, resultCount: 0 } as TaskView & { __mock: true };
  }
  async getTask(taskId: string): Promise<TaskView | undefined> {
    return taskId === MOCK_TASK.taskId ? MOCK_TASK : undefined;
  }
  async listResults(): Promise<ResultView[]> { return MOCK_RESULTS; }
  async retryResult(): Promise<ResultView> {
    return { ...MOCK_RESULTS[0], resultId: 'result_mock_retry', note: 'Mock 重试结果 · 新 ID 示例' } as ResultView & { __mock: true };
  }
  async agentChat(req: { message: string; context: AgentContext }): Promise<AgentReply> {
    const selected = req.context.selectedTitle ? `（上下文：${req.context.selectedTitle}）` : '（当前未选中素材）';
    return {
      id: 'reply_mock_1',
      text: `示例回复${selected}：这是 Mock Agent，不会调用真实模型或渠道。你说：${req.message.slice(0, 80)}`,
      __mock: true
    };
  }
  async tidyCanvas(doc: CanvasDocument): Promise<CanvasDocument> {
    // Deterministic Mock tidy: grid arrangement, preserves all node/edge data.
    const nodes = doc.nodes.map((n, i) => ({ ...n, x: 80 + (i % 3) * 320, y: 80 + Math.floor(i / 3) * 200 }));
    return { ...doc, nodes };
  }
  async getCostSummary(): Promise<CostSummary> { return MOCK_COST; }
}
