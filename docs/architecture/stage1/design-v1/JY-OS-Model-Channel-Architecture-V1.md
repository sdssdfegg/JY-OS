# JY-OS 模型与渠道架构 V1.1（核心商业架构，基于 V1 定向修订）

- 版本：**V1.1.3（Task 与 RequestAttempt 最终数据关系修订，DESIGN ONLY）** — 修订见 `JY-OS-Architecture-Design-V1.1.3-Review-Changes.md`
- 基线：`feat/ui-04-desktop-experience-01` @ `1345d0045896fd8ae5fff76d5da57e2a25aa2f3f`
- 历史交付：V1 `0a24bb4`、V1.1 `f742cd5`、V1.1.1 `63512c0`、V1.1.2 `b3a5d42`（均保留不覆盖）
- 证据标记：**[负责人决策]** / **[已知事实]** / **[待核实]** / **[建议]** / **[现有文档]**
- 关联：Product/Canvas/Creative-Continuity/Data-Task/Security-Cost/Technology-Selection/ADR/Open-Issues

> **重要声明：** 静音中转站 `https://api.jingyin.online/` 的真实 API 协议、模型清单、价格、图片/视频接口**尚未核实**。本文档只给出**逻辑架构与数据模型**；凡涉及具体接口路径、参数、模型 ID、价格数字，一律标记 [待核实]，**不编造**。落实决策 8-14，不自行修改。

---

## 0. 概念定义（必须严格区分）

| 概念 | 定义 | 归属 |
|---|---|---|
| **模型 Model** | 用户认知的生成能力单元（如某文生图模型、某视频模型）。用户从"模型菜单"选择。 | Model Registry（[建议]） |
| **渠道 Channel** | 调用某个模型的一条具体通路：官方 API 直连，或经静音中转站的某条上游。用户从"渠道菜单"选择。 | Channel Registry（[建议]） |
| **Provider / Adapter** | 把不同渠道的 HTTP/协议差异转成统一内部调用的代码层（图片/视频/文本能力各异）。 | Provider Layer（[现有文档] 总设计书 §7） |
| **官方 API** | JY-OS 直接接入的模型官方接口（[负责人决策] 11）。 | 直连 Channel 类型 |
| **静音中转站** | `https://api.jingyin.online/`，**所有非官方/聚合渠道的统一入口**（[负责人决策] 12）。 | 中转 Channel 类型（同一 Base URL） |
| **模型能力** | 该模型支持什么：文生图/图生图/多参考图/遮罩/视频等。 | Model Capability（[现有文档] Capability Registry） |
| **渠道能力** | 该渠道实际支持什么、价格/速度/质量/稳定性/可用模型。 | Channel Metadata（[建议]；[待核实] 来源） |

**关键区分（[负责人决策] 6/9/12）：** 同一模型的"官方渠道"和"中转站渠道"是**两个独立 Channel**，分别展示、分别选择、分别计费；用户在渠道菜单里看到的是"这个模型可用的所有渠道"，不是让用户逐个配置上游 API。

---

## 1. 核心规则执行矩阵（16 条决策中的 8-14）

| 规则 | 决策 | 设计落点 |
|---|---|---|
| 模型菜单与渠道菜单分开 | 8 | UI：两个独立下拉；数据：`selectedModelId` 与 `selectedChannelId` 两个独立状态 |
| 一个模型 N 个渠道、一个渠道服务多个模型 | 9 | **Model N—N Channel**，经 `ModelChannelAvailability` 维护支持关系（V1.1.1 统一口径） |
| 选模型后渠道列表只显示支持该模型的渠道 | 9 | `channelsForModel(modelId)` 过滤；切换模型时清空/校验渠道 |
| 官方 API 直连 | 11 | Channel 类型 `official`，Base URL = 官方地址（[待核实] 具体模型清单） |
| 非官方聚合统一走静音中转站 | 12 | Channel 类型 `relay`，Base URL = `https://api.jingyin.online/`（唯一）；**不为每个上游生成独立用户配置项** |
| 官方渠道与中转站渠道分别展示 | 6/12 | 渠道菜单分组显示 `[官方]` / `[静音中转站]` |
| 免费/付费模型分池 | 10 | 模型菜单分区；`pricingTier: free \| paid` |
| 用户选哪个渠道就调用哪个渠道 | 13 | 任务创建时**固化** `channelId`；调用链只读取该 Channel 的配置，**禁止运行时覆盖** |
| 禁止静默切换渠道 | 13 | 代码约束 + 审计：任何 `channelId` 变更必须用户显式操作；失败重试默认同渠道 |
| 同渠道重试与跨渠道切换区分 | 10(任务书 §3.3) | `retry(scope: same-channel)` vs `switchChannel(targetId)` 两个不同操作 |
| 跨渠道切换必须用户明确授权 | 11 | `switchChannel` 触发确认对话框 + 记录 `authorizedBy=user` |
| Agent 不得绕过用户模型渠道选择 | 14 | Agent 只能使用当前任务的 `selectedModelId/selectedChannelId`；改渠道必须回到用户确认（见 Agent 文档） |

---

## 2. 数据模型（V1.1.1 统一口径，P0-2）

**全系统统一 `Model N—N Channel`**：Model 可支持多个 Channel，Channel 可服务多个 Model；支持关系由 `ModelChannelAvailability` 维护。V1.1 中"一个模型 N 个渠道"的表述扩展为 N—N（不冲突，但在此统一明确）。

- **`Task 1—N ChannelSelection`（V1.1.3 最终）**：一个 Task 通过 `taskId` 关联多条 ChannelSelection——初始选择 + 用户授权后的后续选择，**全部保留不覆盖历史**；**历史关系的唯一来源是 ChannelSelection 表（按 taskId 查询），Task 上不放单数字段**；若需展示"当前选择"只能是展示快照（可由最新 ChannelSelection 重算），不是历史唯一来源。每次 RequestAttempt 通过 `selectionId` 明确关联本次使用的一条（RequestAttempt 1—1 ChannelSelection）。V1.1.1 的"一个任务一条"及 V1.1.2 的 Task 单数 `channelSelection` 示例均已废弃。
- `ChannelPricing`（见 §2A）以 `(modelId, channelId)` 为**联合识别条件**——同一渠道服务不同模型、同一模型走不同渠道，价格各自独立记录。
- 本口径与 `JY-OS-Data-Task-Architecture-V1.md` §5 完全一致。

```
Model {
  id, displayName, modality: text|image|video|edit,
  capabilities: Capability[], pricingTier: free|paid,
  status: active|deprecated, source: official-catalog|relay-catalog|manual
}

Channel {
  id, displayName, type: official|relay,
  baseUrl,  // relay 类型恒为 https://api.jingyin.online/ （[负责人决策] 12）
  upstreamLabel, // 展示用：该中转渠道对应的上游（[待核实] 是否可披露名称）
  authRef,  // 凭证引用（安全存储键），不存明文
  priceInfo, speedTier, qualityTier, stabilityTier, // 元数据 [待核实] 来源
  status, lastCheckedAt
}

ModelChannelAvailability {
  modelId, channelId, enabled,
  // 该渠道对该模型的能力覆盖/限制（[待核实] 数据来源）
}

ChannelSelection {  // V1.1.2：一个 Task 可有多条，初始+后续均保留
  selectionId, taskId, modelId, channelId, selectedAt,
  selectedBy: user|agent,
  isInitial: boolean,          // 初始选择 or 授权后的后续选择
  locked: true,                // 该条选择自身不可被覆盖
  authorizationId?, authorizedBy?, authorizedAt?  // 跨渠道切换的用户授权信息
}
```

**字段来源纪律：** `priceInfo/speedTier/qualityTier/stabilityTier` 的取值来源 [待核实]（官方公开定价？中转站返回？用户自行维护？），在 Open-Issues 中列为负责人决策项；**不得编造价格数字或模型清单**。

### 2A. 价格体系修订（V1.1 新增，P0-3）

**核心修正：模型免费/付费分类 ≠ 渠道实际收费。同一模型在不同渠道的价格必须独立记录。**

严格区分五类价格信息：

| 概念 | 定义 | 数据归属 | 备注 |
|---|---|---|---|
| ① 模型免费/付费分类 | 模型层面的产品分类（免费池/付费池），用于菜单分池展示 | `Model.pricingTier` | [负责人决策] 10；**只是分类，不代表某渠道实际价格** |
| ② 渠道实际收费规则 | 该渠道调用该模型的计费方式（按次/按量/包月等） | `ChannelPricing.rule` | [待核实] 数据来源 |
| ③ 不同渠道价格差异 | 同一模型在不同 Channel 的价格各自独立 | `ChannelPricing(modelId, channelId, price...)` | **一模型多渠价格多记录**，不共享 |
| ④ 预估费用 | 任务发起前基于输入规模与渠道价格的估算 | `Task.costEstimate` | 展示给用户；[建议] 注明"估算" |
| ⑤ 实际费用 | 服务商/中转站返回的实际扣费（可得时） | `Task.actualCost` / `ResultAsset.costInfo` | [待核实] 是否能拿到 |

```
ChannelPricing {
  modelId, channelId,        // 联合键：同模型不同渠道各自一条
  pricingRule, unit, priceValue?, currency,
  source,                    // 数据来源标识：official-doc|relay-response|user-entered|estimated
  updatedAt,                 // 更新时间
  trustStatus: verified|unverified|stale|user-entered   // 可信状态
}
```

**数据纪律（[建议]）：**
- `source / updatedAt / trustStatus` 必须随价格展示，用户能看到"这个价格来自哪里、何时更新、是否可信"。
- `unverified/stale` 价格需明确标注，不作为自动扣费依据。
- 免费池模型在某渠道仍可能产生费用（如加速渠道）时，以**渠道实际收费规则**为准并在 UI 明示（分池与收费解耦）。
- [待核实] 所有真实价格数字、计费单位、数据来源——**不编造**。

### 2B. 中转站 Channel 语义修订（V1.1 新增，P1-1）

**用户选择的是具体可识别的逻辑渠道；所有非官方渠道统一使用 `https://api.jingyin.online/`。**

- `Channel.type=relay` 表示一条**逻辑渠道**（用户在菜单里能识别并选择的项），其 `baseUrl` 恒为中转站统一入口。
- 同一模型若有多个中转上游，**中转站如何区分与路由这些上游尚属 [待核实]**——可能通过模型 ID 映射、渠道标识字段或其它机制，**本设计不假定任何具体方式**。
- **禁止**在没有协议证据时假定"可以通过自定义字段或特定模型 ID 选中某上游"（[负责人] P1-1 明确要求）。
- `Channel.relayRouteHint` 字段预留：[待核实] 中转站协议确认后，才定义如何把逻辑渠道映射到统一入口上的具体路由；未确认前该字段为空，Adapter 不据此构造请求。
- 用户在渠道菜单看到的是"可识别的逻辑渠道名 + 类型标识（官方/中转站）+ 价格来源状态"，而不是让用户逐个配置上游 API（[负责人决策] 12）。
- [待核实] 清单：中转站路由机制、逻辑渠道与上游的映射、是否需在请求中携带渠道标识——全部标记，见 Open-Issues。

**字段来源纪律：** `priceInfo/speedTier/qualityTier/stabilityTier` 的取值来源 [待核实]（官方公开定价？中转站返回？用户自行维护？），在 Open-Issues 中列为负责人决策项；**不得编造价格数字或模型清单**。

---

## 3. 用户选择流程（[建议] 与用户操作主线一致）

```
[创作面板/快捷工具栏/右键菜单] 打开"模型与渠道"选择
   │
   ├─ 第一步：模型菜单
   │    ├─ 免费池（pricingTier=free）
   │    └─ 付费池（pricingTier=paid）
   │    用户点选 modelId
   │
   ├─ 第二步：渠道菜单（自动按 modelId 过滤）
   │    ├─ [官方] 支持该模型的渠道（直连）
   │    └─ [静音中转站] 支持该模型的渠道（统一入口）
   │    每项展示：类型标识、价格/速度/质量/稳定性（可得时）
   │    用户点选 channelId → 系统锁定（ChannelSelection）
   │
   └─ 第三步：发起任务
        └─ Task 携带 { modelId, channelId } → Provider/Adapter 按 channelId 取配置
           （官方：直连官方 API；中转：api.jingyin.online）
```

**切换模型时**：渠道列表按新模型重新过滤；若原 channelId 不支持新模型，提示用户重新选渠道（不静默迁移）。

---

## 4. 调用锁定与禁止静默切换（[建议] 关键实现约束）

1. **固化与多条保留（V1.1.2）**：任务创建时写入初始 `ChannelSelection`（`isInitial=true, locked=true`）；**该记录不被覆盖**。后续若用户授权跨渠道切换，在原 Task 下**新增**一条 ChannelSelection（带授权信息），历史选择全部保留。每次 RequestAttempt 通过 `selectionId` 明确指向本次使用的一条。同渠道重试沿用原选择，跨渠道重试用新选择。
2. **Provider 层约束**：Adapter 的 `invoke(request)` 只能从 request.channelId 解析 Base URL/凭证；**代码层面不提供"自动选择最优渠道"的开关**。
3. **失败处理**：
   - 同渠道重试（网络抖动/限流）：`retry(same-channel)`，**继续使用原 ChannelSelection**；需符合 Security-Cost 文档的费用安全规则（未知收费状态不盲目重试）。
   - 跨渠道切换：必须弹确认框 → 用户明确同意 → 在原 Task 下**新增**一条 ChannelSelection（记录 authorizationId/authorizedBy/authorizedAt）→ 新 RequestAttempt 关联该新选择 → 才允许新渠道调用；**不覆盖初始选择**。
4. **审计（V1.1.2）**：每个 RequestAttempt 记录其 `selectionId` 指向的 modelId/channelId 与实际调用一致；若某次跨渠道的 ChannelSelection 无授权记录，视为违规，纳入验收用例。Task 的初始选择与后续选择均可追溯。
5. **Agent 边界**：Agent 执行创作命令时继承用户当前选择，不能调用 `switchChannel`；如判断需换渠道，只能提出建议并停止，等待用户操作（见 Agent 文档）。

---

## 5. Provider / Adapter 分层（[现有文档] + [建议]）

```
CreationCommand（画布/面板/菜单）
   → Task Engine（Task 携带 ChannelSelection）
      → ModelProvider 统一接口（chat/generateImage/editImage/generateVideo/getTaskStatus/cancel）
         → ChannelAdapter 选择：
             ├─ OfficialAdapter（直连官方 API）
             └─ RelayAdapter（统一 Base URL = api.jingyin.online）
                → 具体模型协议适配（图片/视频/文本各不相同）
```

- **能力协商**：适配前用 Model.capabilities ∩ Channel 能力判断（[现有文档] Capability Registry）；**不假定所有 OpenAI 兼容接口能力相同**（[负责人决策] 任务书要求）。
- **图片/视频异步**：视频类任务通常需提交+轮询+下载；Adapter 抽象状态查询，Task Engine 管轮询（见 Data-Task 文档）。
- **协议细节 [待核实]**：中转站是否 OpenAI 兼容、图片/视频端点、鉴权、返回格式、任务查询方式——**未核实，不写死接口**， Adapter 接口预留扩展点，待负责人提供协议后实现（见 Open-Issues）。

---

## 6. 官方 API 与中转站的边界（[负责人决策] 11/12）

| 维度 | 官方 API | 静音中转站 |
|---|---|---|
| 入口 | 各模型官方 Base URL（[待核实] 清单） | `https://api.jingyin.online/`（唯一） |
| 用户配置 | 凭证按渠道安全存储；不在安装包写死 | 同上；**不要求用户逐上游配置 API** |
| 渠道菜单展示 | `[官方]` 分组 | `[静音中转站]` 分组 |
| 调用路径 | 直连官方 | 经中转站统一入口 |
| 同一模型 | 可同时有官方渠道和多个中转渠道 | 同左，分别展示/分别选择 |

---

## 7. 免费/付费分池（[负责人决策] 10）

- 模型菜单两个分区，免费池在前；`pricingTier` 由 Model Registry 维护（[待核实] 数据来源与更新机制）。
- 分池是**展示与治理**手段，不改变调用锁定规则；付费模型生成前展示费用预览（见 Security-Cost 文档）。
- 用户可切换池，但每次选择仍走完整的模型→渠道两步流程。

---

## 8. 与现有 JY-OS 的关系

[已实现] 正式 app 中**没有任何模型/渠道代码**（只有 Ping IPC）；[原型] Canvas 的 ModelTask 是 Mock 状态模拟，不调用任何 API；[现有文档] 总设计书 §7 有 Provider Adapter 设计但未区分 Channel。**本 V1 是全新设计，需在正式架构中新增 Model/Channel 两个领域模块**，不复用 Mock 实现。

---

## 9. 待核实清单（不编造）

1. 静音中转站真实协议、鉴权方式、图片/视频端点、任务查询接口。
2. 中转站可用模型清单、模型 ID 命名、能力范围。
3. 价格/速度/质量/稳定性的数据来源与可信度。
4. 官方 API 支持哪些模型、是否需要各模型单独配置。
5. 中转站异常（超时/限流/不可用）时的用户提示与费用归属规则。

详见 `JY-OS-Architecture-Open-Issues-V1.md`（[待核实]）。

---

**状态：设计完成（DESIGN ONLY），接口细节待核实后进入实现设计。**
