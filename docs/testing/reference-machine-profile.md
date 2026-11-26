# JY-OS Stage 0 性能参考机配置记录 v0.2

- 文档版本：v0.2（加入 GPU 显存复核与远程会话状态；裁决依据：《JY-OS Stage 0 参考机确认与 Git 治理更新 v0.1》第 1 节）
- 记录日期：2026-11-26；复核日期：2026-11-26
- 依据：负责人裁决 Q8、裁决 v0.1《参考机确认与 Git 治理更新》第 1.1 / 1.2 / 1.3 节
- 证据类型：**[本机实测]** — 数值来自本机 WMI / 注册表 / nvidia-smi 只读查询的实际输出
- 状态：**已由负责人批准为 Stage 0 主性能参考机 R1**（裁决 v0.1 第 1.1 节）

> 用途：为 WP-01 启动时间、内存、包体及后续 WP-02 画布性能测量提供可复现硬件基线。所有性能数据必须注明参考机 R1 与会话/显示状态。

## 0. 基准标识（负责人批准）

`JY-OS Reference Machine R1 / Windows 11 Pro Build 26200 / Intel Core i9-11900 8C16T / 31.72 GB RAM / NVIDIA GeForce RTX 3070 Ti（显存已复核 8192 MiB）/ 1920×1080 / Samsung NVMe SSD`

## 1. 配置清单

| 项 | 值 | 来源 |
|---|---|---|
| OS | Microsoft Windows 11 专业版 | Win32_OperatingSystem |
| OS 版本 / Build | 10.0.26200 / 26200 | Win32_OperatingSystem |
| 架构 | 64 位 | Win32_OperatingSystem |
| CPU | 11th Gen Intel Core i9-11900 @ 2.50GHz | Win32_Processor |
| CPU 最大频率 | 2496 MHz | Win32_Processor.MaxClockSpeed |
| 物理核 / 逻辑线程 | 8 核 / 16 线程 | Win32_Processor |
| 内存 | 31.72 GB | Win32_OperatingSystem.TotalVisibleMemorySize |
| 磁盘（物理） | SAMSUNG MZVL2512HCJQ-00BL7（NVMe SSD，接口标记 SCSI） | Win32_DiskDrive |
| 磁盘容量 | 476.94 GB | Win32_DiskDrive |
| C: 卷 | NTFS，243.21 GB，可用 81.3 GB | Win32_LogicalDisk |
| D: 卷（项目所在） | NTFS，231.55 GB，可用 137.03 GB | Win32_LogicalDisk |
| GPU（物理） | NVIDIA GeForce RTX 3070 Ti，**显存总量 8192 MiB**，驱动 **610.88**（nvidia-smi KMD/CUDA UMD 13.3），UUID GPU-b0564b56-e91d-27d2-332e-feb7e428214a | **nvidia-smi 官方驱动查询**（复核，裁决 1.3 指定优先来源） |
| 显示适配器（虚拟） | GameViewer Virtual Display Adapter（驱动 15.6.5.199）、OrayIddDriver Device（驱动 17.50.19.949） | Win32_VideoController |
| 显示分辨率 | 1920 × 1080 | Win32_VideoController / Win32_DesktopMonitor |
| 电源计划 | **未知**（WMI `root\cimv2\power` 查询返回空，注册表 `UserActivePowerScheme` 读取不可用；按裁决 1.2.5 统一标注"电源计划：未知"，不推测） | 已尝试两种方式；如实标注 |

### 1.1 GPU 显存复核说明（裁决 1.3）

- 初次记录依据 `Win32_VideoController.AdapterRAM` 得到约 4095 MB；按裁决该值**不作为确认的物理显存容量**。
- 本机 `nvidia-smi` 可用（`/c/WINDOWS/system32/nvidia-smi.exe`），只读查询结果：
  - `nvidia-smi -L` → `GPU 0: NVIDIA GeForce RTX 3070 Ti (UUID: GPU-b0564b56-...)`
  - `--query-gpu=...,memory.total,...` → `8192 MiB`
  - `nvidia-smi` 表头 → `Memory-Usage 1626MiB / 8192MiB`，`Driver-Version 610.88`
- 结论：显存总量 **8192 MiB（8 GB）**，驱动 **610.88**，来源为 NVIDIA 官方驱动只读信息，符合裁决 1.3 要求。**不得再使用 4095 MB 这一未核实值。**

### 1.2 远程会话与显示输出状态（裁决 1.2.2 / 1.2.4）

- `SESSIONNAME=Console`；`CLIENTNAME` 为空；`quser` 输出：用户 windows、会话名 console、ID 2、运行中、登录时间 2026/11/25 8:56。
- `qwinsta` 可见 console 会话_active，无 `rdp-tcp` 会话。
- 判定：**当前为物理控制台（Console）会话，不是 RDP/远程桌面会话。**
- 但系统同时装有 GameViewer 与 Oray 虚拟显示适配器。按裁决，图形性能测量必须记录"当前显示输出设备"；出现虚拟适配器时，不得描述为物理直连显示环境结果。
- 本轮 WP-01 的启动/内存/包体测试属于裁决 1.2.3 允许在当前环境执行的项目，报告将标注会话状态；GPU 渲染类指标（画布 FPS 等）本轮不测（属 WP-02，未授权）。

## 2. 测量纪律（来自任务书与裁决）

- 每份性能报告注明参考机 R1、OS Build、测试分辨率、测试数据集、测量工具与具体步骤。
- 图形性能测试记录远程会话状态与显示输出设备；不把虚拟显示结果写成物理直连结果。
- 电源计划统一标注"未知"，不为美化结果擅自调整。
- 本机高于产品最低目标（4 核 / 16GB）；最低配置评估只能做明确标记的 CPU/内存限制模拟测试，不冒充真实低配机。
- 不得只报告"流畅""不卡"等主观结论。

## 3. 数据存储约束（裁决 1.1）

项目目录与本地 SQLite 数据验证使用本机 NTFS 路径（D: 盘）；不得把 SQLite WAL 测试数据库放在网络文件系统或云同步目录。

## 4. Git 身份（供审计追溯）

- 仓库本地身份：`user.name=JY-OS`，`user.email` 已在仓库本地配置（用户提供；按负责人裁决不记录完整邮箱）。
- 仅限本仓库 `.git/config`，未设置 global/system。

---

> 本文件是参考机配置记录，不含性能测量数据（性能数据见 WP-01 报告）。
