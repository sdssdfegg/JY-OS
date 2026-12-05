# JY-OS 创作连续性与创作链 V1

- 版本：**V1.1.3（Task 与 RequestAttempt 最终数据关系修订，DESIGN ONLY）** — 修订见 `JY-OS-Architecture-Design-V1.1.3-Review-Changes.md`
- 历史交付：V1 `0a24bb4`、V1.1 `f742cd5`、V1.1.1 `63512c0`、V1.1.2 `b3a5d42`（均保留不覆盖）
- 基线：`feat/ui-04-desktop-experience-01` @ `1345d0045896fd8ae5fff76d5da57e2a25aa2f3f`
- 证据标记：[负责人决策] / [原型] / [建议] / [待核实]
- 关联：Canvas / Model-Channel / Data-Task / Product 文档

---

## 0. 目标（[负责人决策] 7）

保存完整创作过程，让用户可以**从任意历史结果继续创作**，而不是每次生成都是孤立产物。三类连续性：

- **A：基于原图继续创作**——编辑、换场景、变体、高清化、转视频。
- **B：自由组合素材**——图片、视频、文字提示词、参考图共同参与生成。
- **C：保存完整创作链**——例如白底产品图 → 场景图 → 主图 → 详情图 → 视频。

**不强制节点工作流**（[负责人决策] 3）：创作链是**数据血缘关系**，不是用户必须编排的流程；用户通过"继续创作/组合创作"等自然操作隐式构建创作链，画布可见来源连线只是可选可视化。

---

## 1. 创作链数据模型（[建议]）

```
CreationChain {
  id, projectId, title, createdAt, updatedAt,
  rootAssetIds,        // 起点素材（上传或文本）
  nodes: ChainNode[],  // 有序但非强制线性（可分支）
  status: active|archived
}

ChainNode {
  id, chainId,
  kind: source|generation|composition|edit,
  commandId,           // CreationCommand（见 Canvas 文档）
  inputAssetIds: [],   // 输入（原图/参考/文字）
  parentNodeIds: [],   // 来源节点（可多个→分支）
  taskId,              // V1.1.1：ChainNode 1—1 Task（一次创作步骤一个 Task 一个 ChainNode）
  resultAssetIds: [],  // 该步骤的 N 个结果（ChainNode 1—N ResultAsset；与 Task 1—N 对应）
  modelId, channelId,  // 固化的选择（见 Model-Channel 文档）
  params,              // 生成参数快照
  taskId,              // Task Engine 记录
  version,             // 同一步的版本号
  createdAt, status,
  costInfo             // 可得时（见 Security-Cost）
}

Asset {  // 资产库与画布共用（见 Data-Task）
  id, kind: image|video|text|reference, fileRef/textContent,
  hash, size, width/height/duration,
  source: upload|generated|derived,
  chainId?, chainNodeId?,  // 生成物回指创作链
  projectId, tags
}
```

**关键性质（[建议]）：**
- **血缘可追溯**：每个结果记录输入、命令、模型、渠道、参数、父节点；可回答"这张图是怎么来的"。
- **分支而非覆盖**：从任意历史结果继续创作生成新的 ChainNode（parentNodeIds 指向旧节点），旧版本保留。
- **跨项目复用**：Asset 有独立 ID 与 hash，可被多个项目/创作链引用（见 Asset Manager）。

---

## 2. A 类：基于原图继续创作

| 子能力 | 命令（CreationCommand） | 输入 | 输出 | 创作链记录 |
|---|---|---|---|---|
| 编辑 | `edit-image` | 原图 + 编辑指令/遮罩 | 新图 | parent=原图节点 |
| 换场景 | `change-scene` | 原图 + 场景描述 | 新图 | parent=原图节点 |
| 变体 | `variate` | 原图 + 变体参数 | N 张新图 | parent=原图节点，多个子节点 |
| 高清化 | `upscale` | 原图 | 高清图 | parent=原图节点 |
| 转视频 | `image-to-video` | 原图 + 运动描述 | 视频 | parent=原图节点，kind=generation |

[待核实]：各能力实际依赖的模型能力（Capability）与中转站是否支持；设计只声明命令与血缘，不假定模型支持。

**用户路径（[建议]）**：选中素材 → 快捷工具栏/右键菜单/创作面板任一入口 → 选择 A 类命令 → 选模型与渠道 → 生成 → 结果卡片 → 自动成为原图节点的子节点。

---

## 3. B 类：自由组合素材创作

- 用户在画布上选中**多个素材**（图片/视频/文字/参考图）→ "组合创作"命令 → 创作面板展示多输入槽位。
- 命令参数：提示词（文字素材可嵌入）、参考图列表、目标模态（图/视频）、尺寸/比例、数量。
- 提交为**一个 Task**，携带所有输入 Asset ID；结果为新 Asset，ChainNode 的 `inputAssetIds` 与 `parentNodeIds` 记录全部来源。
- **不要求节点间连线**（[负责人决策] 3）：选区即组合上下文；连线只是可选的来源展示。
- [待核实]：中转站/官方接口对多参考图、视频输入的真实支持能力；Adapter 按能力协商（见 Model-Channel 文档）。

---

## 4. C 类：完整创作链保存与恢复

- 创作链在用户进行"继续创作/组合创作"时**自动构建**，不需要用户手动创建流程图。
- 画布上每个结果卡片可打开"创作链视图"（时间线/树形），展示：白底图 → 场景图 → 主图 → 详情图 → 视频的完整血缘、每步的模型/渠道/参数/费用。
- 支持：
  - 从链中**任意节点继续创作**（生成新分支）。
  - 查看/恢复该节点的**历史版本**（version），恢复不删除后续版本。
  - 整链随项目保存/导出/备份（见 Data-Task 文档）。
- [建议] 创作链视图与画布主视图切换不丢失工作状态；与用户操作主线（Product 文档 §2）一致。

---

### 4A. 多结果与创作链关系（V1.1.1 统一，P0-1）

**一个创作步骤 = 一个 Task = 一个 ChainNode；该步骤产出 N 个 ResultAsset，全部关联到这同一个 ChainNode。**

- `ChainNode.taskId` + `ChainNode.resultAssetIds[]`：一次创作（一个 Task）对应一个 ChainNode，ChainNode 关联该 Task 的 N 个结果（候选/批量）。每个结果是独立 ResultAsset/Asset ID，独立状态。
- **统一口径**：`Task 1—1 ChainNode`；`ChainNode 1—N ResultAsset`；`ResultAsset 1—1 Asset`。**V1.1 中"成功结果各自建 ChainNode"的表述已废弃**（与"一个 ChainNode 产生多个结果"冲突）。
- **从单个结果继续创作（P0-1）**：以某个成功结果为输入发起新创作 → 新建**另一个 Task + 另一个 ChainNode**，新 ChainNode 的 parent 指向**原 ChainNode**（血缘分支在 ChainNode 层），兄弟结果仍归属原 ChainNode。失败/取消结果保留审计记录，但不生成成功结果的创作分支、不作为继续创作的 parent。
- 释放到画布：每个 ResultAsset 独立释放为 CanvasNode；CanvasNode 以 Asset ID 引用素材，可额外保留 resultAssetId 用于追溯（见 Data-Task §5/P0-3）。
- 整体创作链视图展示同一步的多结果（候选组）及其被选择/继续的情况（分支以 ChainNode 呈现）。

数据关系与删除规则遵循 `JY-OS-Data-Task-Architecture-V1.md` §5 / §5A（全系统唯一口径）。

## 5. 结果生命周期（[负责人决策] 6，图片与视频一致）

```
生成完成 → 结果 Asset + 结果卡片
   ├─ 预览（缩略图/视频首帧，按需加载大文件）
   ├─ 比较（同 ChainNode 的历史版本并排，展示参数/模型/渠道差异）
   ├─ 选中（进入创作面板，可作为下一步输入）
   ├─ 释放到画布（实体化为画布节点，带 Asset ID + Chain ID）
   ├─ 继续创作（→ A/B 类命令，新 ChainNode）
   └─ 删除（区分"从画布移除"与"从磁盘删除"，引用计数保护）
```

- 视频结果额外：播放器、时长、关键帧预览；异步任务状态（提交/生成中/完成/失败）由 Task Engine 推送（见 Data-Task 文档）。
- 删除保护：被其他创作链节点引用的 Asset 不可从磁盘删除，仅移除引用（见 Asset Manager）。

---

## 6. 历史版本与来源关系（[建议]）

- 每个 ChainNode 的 `version` 支持多版本；"恢复旧版本"= 以旧结果 Asset 为输入新建 ChainNode，原链完整保留。
- 来源关系在画布上以**可选连线**显示（React Flow 原生 Handle，已验证），线只表示"由…生成"，不触发执行。
- 历史版本与 Task 记录关联：可查看当时用的模型/渠道/参数/费用（审计，见 Security-Cost 文档）。

---

## 7. 与原型的关系（[原型] 不等于正式实现）

原型（canvas-engine-spike）实现的是：localStorage 快照恢复、Undo/Redo、Mock Task 状态、六类节点与可选连线——**没有**创作链、血缘、版本树、真实生成结果生命周期。这些是 V1 新设计，不能把原型快照恢复当成正式创作链持久化。

---

## 8. 待核实事项

1. 中转站/官方接口对 A/B/C 各类命令的真实能力支持（尤其视频、多参考图）。
2. 视频生成异步任务的回调/轮询机制（[待核实]，见 Model-Channel/Data-Task）。
3. 费用信息能否随结果返回并写入 ChainNode。
4. 创作链导出的目标格式（项目备份 vs 通用格式）——建议后续裁决。

---

**状态：设计完成（DESIGN ONLY）。**
