# JY-OS 架构设计 V1.1.3 修订对照与最终关系图

- 任务：STAGE1-ARCHITECTURE-DESIGN-V1.1.3（Task 与 RequestAttempt 最终数据关系修订）
- 基线：`b3a5d4293b8de3490cd8d60d888aec89dd9fb9b5`（V1.1.2）
- 分支：`docs/stage1-architecture-design-v1.1.3`（独立，不覆盖 V1/V1.1/V1.1.1/V1.1.2）
- 日期：2026-12-05
- 性质：DESIGN ONLY

---

## 一、修订对照

| 编号 | 审核问题 | 修订位置 | 修订内容 | 遗留 |
|---|---|---|---|---|
| **P0-1** | Data-Task §5 已 Task 1—N ChannelSelection，但 §6A Task 结构示例仍保留单数 `channelSelection(锁定)` | Data-Task §6A（Task 结构）、§6A-1；Model-Channel §2；Security-Cost §3；ADR-V1.1.3-001；Overview §3D；本文件 §二 | **删除单数 channelSelection 字段**；Task 通过 taskId 关联多条 ChannelSelection（历史关系唯一来源）；每条独立 selectionId；Attempt 用 selectionId 关联；初始/后续授权选择均保留；当前选择仅展示快照非历史来源 | 无 |
| **P0-2** | 一次 RequestAttempt 返回多结果未完整表达 | Data-Task §5/§6A-2/§6C；Security-Cost §9A；ADR-V1.1.3-002；Overview §3D；本文件 §三/§四 | 引入 `RequestAttemptResult` 关联实体（明确主外键与基数）；Attempt 0—N Result、Result 1—N Attempt；初始批量/部分成功/失败重试均以此表达；新结果新 ID 归属原 Task+ChainNode；已成功不重生成；Attempt 保留费用/渠道/状态/审计 | UI 展示层 D11 仍待定（不影响数据关系） |

---

## 二、Task / ChannelSelection / RequestAttempt / ResultAsset 最终关系图

```
┌──────────────────────────────────────────────────────────────────┐
│ Task                                                              │
│  - 无单数 channelSelection 字段                                    │
│  - taskId 关联 1—N ChannelSelection（历史关系唯一来源）              │
│  - currentSelectionSnapshot?（仅展示快照，可重算，非历史来源）       │
│  - Task 1—1 ChainNode（不变）                                      │
└────┬──────────────────┬──────────────────────┬────────────────────┘
     │ 1—N              │ 1—N                  │ 1—N
     ▼                  ▼                      ▼
┌──────────────┐  ┌──────────────────┐  ┌────────────────────┐
│ChannelSelection│ │ RequestAttempt  │  │ ResultAsset        │
│ selectionId   │◄─┤ selectionId(1—1)│  │ resultId           │
│ taskId        │  │ attemptId        │  │ taskId             │
│ modelId       │  │ requestStage     │  │ chainNodeId        │
│ channelId     │  │ costStatus       │  │ status             │
│ isInitial     │  │ actualCost?      │  │ assetId (1—1 Asset)│
│ authorization │  │ selectionId → CS │  └─────────┬──────────┘
└──────────────┘  └────────┬─────────┘            │
                           │                      │
                           │  ┌───────────────────────────────┐
                           └─►│ RequestAttemptResult          │◄─┘
                              │ attemptId (FK→Attempt)        │
                              │ resultId  (FK→ResultAsset)    │
                              │ relation: generated |         │
                              │           retry_target |      │
                              │           retry_result        │
                              │ createdAt                     │
                              │ PK: (attemptId,resultId,relation)│
                              └───────────────────────────────┘

基数（唯一权威：Data-Task §5 / §6A-2 / §6C）：
- Task 1—N ChannelSelection（按 taskId 查，历史唯一来源）
- RequestAttempt 1—1 ChannelSelection（selectionId）
- RequestAttempt 0—N ResultAsset ｜ ResultAsset 1—N RequestAttempt（经 RequestAttemptResult）
- Task 1—1 ChainNode ｜ ChainNode 1—N ResultAsset（不变）
- ResultAsset 1—1 Asset ｜ CanvasNode 1—1 Asset + 0—1 resultAssetId（追溯）
- Task 1—N RequestAttempt ｜ Task 1—N TaskEvent
```

---

## 三、一次请求返回多个结果的关系示意（P0-2）

```
初始批量请求 A1（selectionId=S1，costStatus=charged）
   │
   ├─ RequestAttemptResult(A1, R1, generated) → ResultAsset R1 (succeeded)
   ├─ RequestAttemptResult(A1, R2, generated) → ResultAsset R2 (failed)
   └─ RequestAttemptResult(A1, R3, generated) → ResultAsset R3 (succeeded)

关系说明：
- 一次 A1 产生 3 个 ResultAsset（0—N 中的 N=3），全部归属同一 Task + 同一 ChainNode。
- 每个 ResultAsset 经 RequestAttemptResult 反查产生它的 Attempt = A1。
- 成功/失败差异体现在 ResultAsset.status，不改变"由 A1 generated"的关联。
- A1 保留渠道(S1)、费用(charged/actualCost)、状态(result_returned)与审计。
- 若某次 Attempt 仅查询状态未产生结果（如 status_query），则 RequestAttemptResult 为 0 条 —— 即 0—N 中的 0。
```

---

## 四、部分成功与失败重试状态示意（P0-2）

```
Task T1（status=partial_succeeded，1—1 ChainNode C1）

初始阶段：
  A1 ──generated──> R1(succeeded)
     ──generated──> R2(failed)      ← 失败历史，保留不覆盖
     ──generated──> R3(succeeded)

失败重试阶段（同渠道：沿用 S1；跨渠道：新增 S2 需用户授权）：
  A2 ──retry_target──> R2            ← 指向原失败结果
     ──retry_result──> R4(succeeded) ← 新 ResultAsset ID，归属 T1 + C1
     （A2.selectionId = S1 或 S2）

结果状态：
  R1 succeeded（不重生成）  R2 failed（历史保留）  R3 succeeded（不重生成）  R4 succeeded（新结果）

三层状态：
  Task: partial_succeeded（由 R1/R3/R4 成功 + R2 失败聚合）
  ResultAsset: R1/R3/R4=succeeded, R2=failed
  RequestAttempt: A1=result_returned, A2=result_returned（各自保留费用/渠道/状态/审计）

约束校验：
  ✓ A2 是新 Attempt，不覆盖 A1
  ✓ R2 失败记录保留，不被 R4 覆盖
  ✓ R4 新 ID，仍归属 T1 + C1（ChainNode 1—N ResultAsset 不变）
  ✓ 已成功 R1/R3 不重新生成
  ✓ A2 以 retry_target/retry_result 串联 R2 与 R4
  ✓ 费用状态未知时不重发（见 Data-Task §6B）
```

---

## 五、修改文件清单（V1.1.2 → V1.1.3）

| # | 文件 | 修订摘要 |
|---|---|---|
| 1 | `JY-OS-Data-Task-Architecture-V1.md` | §5 加 RequestAttempt 0—N Result + RequestAttemptResult 关联实体；§6A Task 删单数 channelSelection、加展示快照说明；新增 §6A-1/§6A-2；§6C RequestAttempt 去单数字段、改用关联实体 |
| 2 | `JY-OS-Model-Channel-Architecture-V1.md` | §2 ChannelSelection 最终表述（taskId 关联、历史唯一来源、展示快照非来源） |
| 3 | `JY-OS-Security-Cost-Governance-V1.md` | §9A 重试身份安全改为 RequestAttemptResult 表达（0—N、费用/渠道/状态/审计） |
| 4 | `JY-OS-Architecture-Decision-Records-V1.md` | 新增 ADR-V1.1.3-001/002 |
| 5 | `JY-OS-Architecture-Overview-V1.md` | §3D V1.1.3 要点 |
| 6 | `JY-OS-Creative-Continuity-V1.md` | 版本头 V1.1.3（口径由 Data-Task §5 统一，无实质变化） |
| 7 | `JY-OS-Canvas-Architecture-V1.md` | 版本头 V1.1.3（同上） |
| 8 | `JY-OS-Agent-Skill-MCP-Architecture-V1.md` | 版本头 V1.1.3（同上） |
| 9 | `JY-OS-Product-Architecture-V1.md` | 版本头 V1.1.3（同上） |
| 10 | `JY-OS-Architecture-Open-Issues-V1.md` | 版本头 V1.1.3（未决事项状态不变） |
| 11 | `JY-OS-Architecture-Design-V1.1.3-Review-Changes.md` | 本文件（新增） |
| — | `JY-OS-Technology-Selection-V1.md` | 未改动（无实质变化） |
| — | V1 / V1.1 / V1.1.1 / V1.1.2 历史交付 | 保留不改写 |

---

## 六、全部相关文档一致性检查

| 检查项 | 结果 |
|---|---|
| 10 份专题文档版本头均为 V1.1.3 | ✓ |
| Task 单数 `channelSelection` 字段残留 | ✓ 已删除（Data-Task §6A），仅历史说明提及 |
| Task 1—N ChannelSelection + selectionId 关联 | ✓ Data-Task §5/§6A-1、Model-Channel §2、ADR、Overview |
| RequestAttempt 0—N ResultAsset + RequestAttemptResult 主外键/基数 | ✓ Data-Task §5/§6A-2/§6C、Security-Cost §9A、ADR、本文件 |
| Task 1—1 ChainNode、ChainNode 1—N ResultAsset 未变 | ✓ 全文档一致 |
| 16 条产品决策未改 | ✓ ADR 附录 A 原样 |
| 仅文档修改 | ✓ 无源码/配置/依赖/锁文件 |

---

## 七、剩余未解决问题（非关系冲突，保持原状态）

- **D11**：UI 如何展示"失败历史结果 + 新成功结果"并列（展示层待定）。
- **U11**：服务商幂等/任务查询能力 [待核实]（协议层）。
- **D2-D12 / U1-U14**：Open-Issues 中其余待决策/待核实事项保持原状态，未擅自关闭。
- `RequestAttemptResult` 主键候选取 `(attemptId, resultId, relation)` 或加 `lineNo` 区分同类多条——**实现层细化待后续架构落地阶段决定**，不影响本 V1.1.3 关系设计。

**关系冲突结论：不存在未解决的数据关系冲突。** V1.1.2 遗留的两项（Task 单数字段残留、Attempt 多结果表达缺失）均已解决。

---

## 八、停止点

**STAGE1-ARCHITECTURE-DESIGN-V1.1.3：完成，等待 ChatGPT 最终审核。** 本任务不授权架构冻结与正式功能开发。到此停止。
