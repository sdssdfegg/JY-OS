# JY-OS Stage 0 性能参考机配置记录

- 文档版本：v0.1
- 记录日期：2026-11-26
- 依据：负责人裁决 v0.1 Q8（将本次审计机暂定为 Stage 0 主参考机，并要求补齐硬件信息）
- 证据类型：**[本机实测]** — 所有数值来自本机 WMI / 注册表只读查询的实际输出
- 状态：待负责人确认

> 用途：为 WP-01 启动时间、内存、包体及后续 WP-02 画布性能测量提供可复现的硬件基线。所有性能数据必须注明是在此配置下测得。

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
| GPU（物理） | NVIDIA GeForce RTX 3070 Ti，驱动 32.0.16.1088，显存约 4095 MB | Win32_VideoController |
| 显示适配器（虚拟） | GameViewer Virtual Display Adapter（驱动 15.6.5.199）、OrayIddDriver Device（驱动 17.50.19.949） | Win32_VideoController |
| 显示分辨率 | 1920 × 1080 | Win32_VideoController / Win32_DesktopMonitor |
| 电源计划 | **未能读取**（WMI `root\cimv2\power` 查询返回空，注册表 `UserActivePowerScheme` 读取不可用） | 已尝试两种方式；如实标注 |

## 2. 说明与限制

1. 本机存在虚拟显示适配器（GameViewer / OrayIdd），表明可能处于远程桌面/虚拟显示环境。图形性能测量（尤其画布 FPS）可能受虚拟显示与远程会话影响，**测量时必须记录是否为远程会话**；必要时在物理直连显示环境重测。
2. 磁盘为 NVMe SSD（Samsung MZVL2 系列），接口在 WMI 中标记为 SCSI，属正常枚举结果。
3. 电源计划无法读取，无法确认当前是否处于"高性能"模式。性能数据应注明"电源模式未知"，或由负责人提供。
4. 本机为 32GB / 8 核机器，**高于**产品最低目标设备（4 核 / 16GB RAM）。按裁决 v0.1 Q8，没有真实低配设备时只能做 CPU/内存限制下的**模拟压力测试**，且必须标记为"模拟测试"，不得冒充真实低配机测试。

## 3. 测量纪律（来自任务书）

- 固定测试设备、OS 版本、测试数据和测量工具后再建立基线。
- 每次性能数据附：操作步骤、测量方式、原始结果。
- 不得只报告"流畅""不卡"等主观结论。

## 4. Git 身份（本轮配置，供审计追溯）

- 仓库本地身份：`user.name=JY-OS`，`user.email=35373277@qq.com`（用户提供，`git config --local`）。
- 仅限本仓库，未设置 global/system。

---

> 本文件是参考机配置记录，不含任何性能测量数据（WP-01 尚未获授权开始）。
