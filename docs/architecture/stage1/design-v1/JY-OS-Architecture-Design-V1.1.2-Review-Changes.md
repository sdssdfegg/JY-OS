# JY-OS 架构设计 V1.1.2 修订对照与最终关系图

- 任务：STAGE1-ARCHITECTURE-DESIGN-V1.1.2（最后两项数据关系一致性修订）
- 审核基线：`63512c0d7ae880dc9a2c94ee5c50fa816c23d419`（V1.1.1）
- 修订分支：`docs/stage1-architecture-design-v1.1.2`
- 日期：2026-12-05
- 性质：READ / WRITE DOCUMENT ONLY

---

## 一、修订对照

| 编号 | 审核问题 | 修订位置 | 修订内容 | 遗留 |
|---|---|---|---|---|
| **P0-1** | Data-Task §5 `Task 1—1 ChannelSelection` 与 §6B/§6C 跨渠道重试新增选择矛盾 | Data-Task §5/§6B/§6C、Model-Channel §2/§4、Security-Cost §3/§4/§9A、ADR-V1.1.2-001、Overview §3C、本文件 §二 | 统一 `Task 1—N ChannelSelection`（初始+后续均保留不覆盖）；`RequestAttempt 1—1 ChannelSelection`（selectionId 明确关联）；同渠道重试用原选择、跨渠道用新选择（需授权记录）；**Task 1—1 ChainNode 不变** | 无（一致性已解决） |
| **P0-2** | 失败结果重试后 ResultAsset 身份不明确（V1.1.1"新 ResultAsset 或更新状态"含糊） | Data-Task §5/§6B/§6C、Security-Cost §9A、ADR-V1.1.2-002、Overview §3C、本文件 §三 | 每次请求独立 Attempt 不覆盖；已成功结果不重生成；失败历史 ResultAsset 保留；重试成功用**新 ResultAsset ID** 且归属原 Task + 原 ChainNode；Attempt 以 retryOf/newResultId 串联三者 | UI 如何展示失败与新成功并列 [待定，关联 D11] |

---

## 二、Task / ChannelSelection / RequestAttempt 最终关系图（P0-1）

```
┌─────────────────────────────────────────────────────────────┐
│ Task（整体创作任务）                                          │
│  Task 1—1 ChainNode（不变）                                   │
└───────┬──────────────────┬──────────────────────────────────┘
        │ 1—N              │ 1—N
        ▼                  ▼
┌──────────────────┐  ┌──────────────────┐
│ ChannelSelection │  │ RequestAttempt   │
│ selectionId      │◄─┤ selectionId(1—1) │
│ taskId           │  │ attemptId        │
│ modelId/channelId│  │ resultId         │
│ isInitial        │  │ retryOf/newResult│
│ locked=true      │  │ requestStage     │
│ authorizationId? │  │ idempotencyKey?  │
│ authorizedBy?    │  │ costStatus       │
└──────────────────┘  └──────────────────┘
   ▲ 初始 + 后续（授权）均保留，不覆盖

关系摘要（唯一权威：Data-Task §5）：
- Task 1—N ChannelSelection；Task 1—N RequestAttempt
- RequestAttempt 1—1 ChannelSelection（本次请求明确使用哪条选择）
- 同渠道重试 → 沿用原 ChannelSelection；跨渠道重试 → 新增 ChannelSelection（用户授权 + 授权信息）+ 新 Attempt 关联新选择
- Task 1—1 ChainNode 保持不变
- ChannelPricing 联合键 (modelId, channelId) 不变
```

---

## 三、Task / ResultAsset / RequestAttempt 重试状态图（P0-2）

```
                       ┌──────────────────────────────┐
                       │ Task（整体，1—1 ChainNode）    │
                       │ partial_succeeded 层           │
                       └───────────┬──────────────────┘
                                   │ 1—N
         ┌─────────────────────────┼─────────────────────────┐
         ▼                         ▼                         ▼
┌─────────────────┐        ┌─────────────────┐        ┌─────────────────┐
│ ResultAsset R1  │        │ ResultAsset R2  │        │ ResultAsset R3  │
│ succeeded       │        │ failed(历史保留)│        │ succeeded       │
│ 不重生成        │        │ 不被覆盖        │        │ 不重生成        │
└────────┬────────┘        └────────┬────────┘        └─────────────────┘
         │                          │ retryOf
         │                          ▼
         │                 ┌──────────────────┐
         │                 │ RequestAttempt A2│
         │                 │ retryOf=R2       │
         │                 │ selectionId→新选择│
         │                 └────────┬─────────┘
         │                          │ newResultId
         │                          ▼
         │                 ┌──────────────────┐
         │                 │ ResultAsset R4   │
         │                 │ succeeded（新ID）│
         │                 │ 同 Task / ChainNode│
         │                 └──────────────────┘
         ▼
┌──────────────────┐
│ RequestAttempt A1│（初始请求，独立保留）
└──────────────────┘

规则：
1. 每次实际请求 = 独立 RequestAttempt（A1、A2…），不覆盖历史。
2. 已成功 R1/R3 绝不重新生成。
3. 失败 R2 历史保留，不被覆盖或删除。
4. 重试成功 → 新 ResultAsset R4（新 ID），不复用 R2 的 ID。
5. R4 仍归属原 Task + 原 ChainNode（ChainNode 1—N ResultAsset 不变）。
6. A2 以 retryOf=R2 + newResultId=R4 串联失败记录与新成功结果。
7. Task 1—1 ChainNode、ChainNode 1—N ResultAsset 均不变。
```

**三层状态**：Task 层（succeeded/partial_succeeded/failed/cancelled/unknown）→ ResultAsset 层（pending/succeeded/failed/cancelled，每个结果独立）→ RequestAttempt 层（requestStage: submitted/submitting/accepted/result_returned/timeout/status_query；costStatus: unknown/not_charged/charged/refunded [待核实]）。

---

## 四、修改文件清单（V1.1.2 相对 V1.1.1）

| # | 文件 | 修订摘要 |
|---|---|---|
| 1 | `JY-OS-Data-Task-Architecture-V1.md` | §5 关系（Task 1—N ChannelSelection、Attempt 1—1 Selection、ResultAsset 重试身份）；§6B 跨渠道/重试规则；§6C RequestAttempt 加 selectionId/retryOf/newResultId + V1.1.2 关联规则 |
| 2 | `JY-OS-Model-Channel-Architecture-V1.md` | §2 ChannelSelection 多条保留 + 模型加字段；§4 固化/锁定/跨渠道/审计规则 |
| 3 | `JY-OS-Security-Cost-Governance-V1.md` | §3 选择锁定多条；§4 渠道变更表；§9A 同/跨渠道+重试身份安全 |
| 4 | `JY-OS-Architecture-Decision-Records-V1.md` | 新增 ADR-V1.1.2-001/002 |
| 5 | `JY-OS-Architecture-Overview-V1.md` | §3C V1.1.2 一致性要点 |
| 6 | `JY-OS-Creative-Continuity-V1.md` | 版本头 V1.1.2（内容口径已由 Data-Task §5 统一，无实质变化） |
| 7 | `JY-OS-Canvas-Architecture-V1.md` | 版本头 V1.1.2（同上） |
| 8 | `JY-OS-Agent-Skill-MCP-Architecture-V1.md` | 版本头 V1.1.2（同上） |
| 9 | `JY-OS-Product-Architecture-V1.md` | 版本头 V1.1.2（同上） |
| 10 | `JY-OS-Architecture-Open-Issues-V1.md` | 版本头 V1.1.2（未决事项状态不变） |
| 11 | `JY-OS-Architecture-Design-V1.1.2-Review-Changes.md` | 本文件（新增） |
| — | `JY-OS-Technology-Selection-V1.md` | 未改动（无实质变化） |
| — | V1 / V1.1 / V1.1.1 历史 Review-Changes、Delivery | 保留不改写 |

---

## 五、跨文档一致性检查结果

| 检查项 | 结果 |
|---|---|
| 10 份专题文档版本头均为 V1.1.2 | ✓ |
| `Task 1—1 ChannelSelection` 残留（仅历史说明中） | ✓ V1.1.1 表述已在 Data-Task §5/Model-Channel §2 明确废弃 |
| `RequestAttempt 1—1 ChannelSelection` 一致性 | ✓ Data-Task §5/§6C、Model-Channel §2/§4、本文件 §二 |
| 重试 ResultAsset 身份规则一致性 | ✓ Data-Task §6B/§6C、Security-Cost §9A、ADR、本文件 §三 |
| `Task 1—1 ChainNode`、`ChainNode 1—N ResultAsset` 不变 | ✓ 全部文档保持一致 |
| 16 条产品决策未改 | ✓ ADR 附录 A 原样 |
| 仅文档修改 | ✓ 无源码/配置/依赖/锁文件改动 |

---

## 六、是否存在尚未解决的关系冲突

**结论：不存在未解决的数据关系冲突。** V1.1.1 遗留的两项矛盾（`Task 1—1 ChannelSelection` vs 跨渠道新选择；失败结果重试身份含糊）均已在 V1.1.2 统一解决，且未改变 `Task 1—1 ChainNode`、`ChainNode 1—N ResultAsset` 等已确认关系。

**非关系冲突的待定事项（非本次新增，保持原状态）**：
- D11：UI 如何展示"失败历史结果 + 新成功结果"并列（展示层待定，不影响数据关系）。
- U11：服务商幂等/任务查询能力 [待核实]（协议层，不影响数据关系）。
- 其余 Open-Issues D2-D12、U1-U14 保持原状态，未擅自关闭。

---

## 七、停止点

**STAGE1-ARCHITECTURE-DESIGN-V1.1.2：完成，等待 ChatGPT 最终审核。** 本任务不授权架构冻结与正式功能开发。到此停止。
