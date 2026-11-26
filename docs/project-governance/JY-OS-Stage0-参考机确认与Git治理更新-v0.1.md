# JY-OS Stage 0 参考机确认与 Git 治理更新

- 文档版本：v0.1
- 签发日期：2026-11-26
- 签发角色：项目负责人 / 总架构师（ChatGPT）
- 适用项目：`D:\源码开发\JY-OS`
- 状态：正式裁决

---

## 1. 正式裁决

### 1.1 Stage 0 主性能参考机

批准《JY-OS Stage 0 性能参考机配置记录 v0.1》所述设备作为 Stage 0 主性能参考机 R1。

基准标识：

`JY-OS Reference Machine R1 / Windows 11 Pro Build 26200 / Intel Core i9-11900 8C16T / 31.72 GB RAM / NVIDIA GeForce RTX 3070 Ti（显存容量待复核）/ 1920×1080 / Samsung NVMe SSD`

项目 D 盘为 NTFS，性能测试的项目目录和本地 SQLite 数据验证应使用本机 NTFS 路径，不得把 SQLite WAL 测试数据库放在网络文件系统或云同步目录。

### 1.2 测量约束

1. 每份性能报告必须注明参考机 R1、操作系统 Build、测试分辨率、测试数据集、测量工具和具体步骤。
2. 每次图形性能测试必须记录是否处于远程桌面/远程控制会话，以及当前显示输出设备。出现 GameViewer、Oray 等虚拟显示适配器时，不得把该次结果描述为物理直连显示环境结果。
3. Electron 启动、CPU、内存、安装包大小等测试可以先在当前环境执行，但应记录远程会话状态。
4. 画布 FPS、GPU 渲染、拖动/缩放延迟等图形指标应优先安排物理显示器直连对照测试；无法进行时，必须标注“远程/虚拟显示环境结果”，不得与物理直连结果混为一谈。
5. 电源计划目前未知。未取得可靠证据前，统一标注“电源计划：未知”，不得推测为平衡或高性能模式，也不得为了美化结果擅自调整。
6. 该设备高于产品目标最低配置（4 核 / 16 GB）。需要评估最低配置时，只能另外进行明确标记的 CPU/内存限制模拟测试；不得将模拟测试冒充真实低配设备测试。

### 1.3 GPU 显存复核

参考机记录中 GPU 显存约 4095 MB。该值暂不视为已经确认的物理显存容量。

执行 Agent 应使用 NVIDIA 官方驱动提供的只读信息（优先 `nvidia-smi`，如可用）复核 GPU 型号、显存总量和驱动版本；可辅以 Windows 显示适配器信息。不得仅依赖 `Win32_VideoController.AdapterRAM` 就认定物理显存容量。

如果无法确认，应记录为“显存容量未核实”，不要猜测或补填。

---

## 2. Git 身份状态更新

用户已在 JY-OS 仓库本地配置 Git `user.name` 与 `user.email`，使用 `git config --local`，未配置 global/system。

因此此前“Git 身份缺失”的阻塞项已解除，但首次 commit 尚需执行 Agent 核实并完成。

执行 Agent 必须：

1. 在项目目录执行 `git config --local --get user.name` 与 `git config --local --get user.email`，确认两项均非空；不要在报告、截图或聊天中暴露完整邮箱。
2. 确认 `git config --show-origin --get user.name` 和 `git config --show-origin --get user.email` 指向当前仓库 `.git/config`，不得擅自改成 global/system 配置。
3. 执行 `git status --short`、`git diff --cached --stat`、`git diff --cached --name-only`，审查所有待提交文件。
4. 检查是否有密钥、密码、token、个人数据、临时文件、缓存、构建产物或不应提交的内容。特别检查 `.env*`、credentials、日志、`.workbuddy/` 和测试输出。
5. 将 P0 报告及 WP-00 全部五份正式交付物纳入版本控制；核对所有治理文件、勘误说明、README、AGENTS.md、`.gitignore`。
6. 只有在暂存清单经核验无敏感信息且符合治理规范后，才执行首次本地 commit。提交信息建议：`chore(governance): establish JY-OS Stage 0 baseline`。
7. 不设置 Git remote，不推送任何远端。
8. 提交后报告 commit hash、提交文件清单、`git status --short` 结果与 `git log -1 --oneline`。不得伪造提交结果。

---

## 3. WP-01 授权状态

此前签发的《JY-OS Stage 0 正式审查裁决与 WP-01 执行授权 v0.2》继续有效。本文件只补充参考机确认和 Git 治理状态，不替代、不扩大原 WP-01 授权范围。

允许按原 WP-01 范围开展 Electron 桌面容器最小技术验证，包括：

- Electron / Forge / Vite / React / TypeScript / Oxlint 工具链的安装与最小构建验证；
- 主进程、渲染进程、Preload 和类型化 IPC；
- 文件对话框及受限文件读写验证；
- 后台进程隔离、模拟任务、取消与资源释放验证；
- 开发模式启动、生产构建和 Windows 打包验证；
- 启动耗时、空闲内存、构建产物大小等数据采集。

仍然禁止：

- 开始 WP-02 至 WP-05；
- 开发正式产品业务功能或完整 UI；
- 接入真实收费模型、真实 MCP Server、生产账户或真实用户密钥；
- 未经批准安装 MSVC、Windows SDK、Visual Studio Build Tools、Rust 等大型系统工具链；
- 设置 Git remote 或推送远端；
- 擅自改变已裁决的版本基线和项目架构。

如 WP-01 遇到必须安装大型工具链、变更技术版本、扩大文件操作范围或突破原授权边界的情况，必须停止并向项目负责人提交证据与申请，不得自行继续。

---

## 4. 给执行 Agent 的本轮任务

按顺序完成：

1. 将本文件归档到 `docs/project-governance/`，不得覆盖同名已有文件；如存在则先报告并比较。
2. 将《性能参考机配置记录》归档到 `docs/architecture/stage0/`，保留原始内容，并在报告中引用本裁决。
3. 按第 2 节完成 Git 身份核验、暂存审查和首次本地 commit。
4. 按第 1.3 节只读复核 GPU 显存；记录远程会话/显示适配器及电源计划状态。无法读取的项目如实标注，不绕过系统安全策略。
5. 继续按此前 v0.2 正式授权执行 WP-01，不扩大工作范围。
6. WP-01 完成后停止，提交完整报告、原型源码路径、测试命令与输出、性能原始数据、依赖清单、已知问题和 Git commit 信息，等待负责人审查。

## 5. 执行纪律

- 区分“官方声明”“本机实测”“推断”“待验证”。
- 不以截图代替命令结果，不以主观“流畅”代替性能数据。
- 不报告未实际执行的命令或测试。
- 不把远程/虚拟显示测量当作物理直连结果。
- 不将模拟低配测试描述为真实低配设备测试。
- 不泄露 Git 邮箱、API 凭证或个人数据。
- 所有文件均在 `D:\源码开发\JY-OS` 内按项目结构归档。

---

**项目负责人裁决：参考机 R1 已批准；Git 身份阻塞项已解除，待执行 Agent 核验并完成首次本地提交；WP-01 继续按既有 v0.2 授权执行。**
