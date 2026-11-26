# R1-01 Node 24.22.3 主机环境复验证据

- 日期：2026-11-26
- 结论：PASS（Node 24.22.3 主机环境下 install / typecheck / lint / make 全部通过）

## 1. Node 24.22.3 取得方式（受控、隔离）

- 来源：**官方 nodejs.org**（非第三方镜像）
  - ZIP: `https://nodejs.org/dist/v24.22.3/node-v24.22.3-win-x64.zip`
  - 官方校验清单: `https://nodejs.org/dist/v24.22.3/SHASUMS256.txt`
- 官方期望 SHA-256: `e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f`
- 实际 SHA-256: `e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f` → **SHA256_MATCH**
- 解压位置（隔离，不覆盖用户机器 Node）:
  `D:\源码开发\JY-OS\prototypes\.tools\node24\node-v24.22.3-win-x64\`
- 未安装大型系统工具链；仅为便携 Node 运行时解压。

## 2. 版本证据（[本机实测]，PATH 前置 Node24 后）

```text
node --version:               v24.22.3
process.versions.node:        24.22.3
corepack --version:           0.36.0        (Node24 自带)
corepack pnpm --version:      12.23.0       (packageManager 锁定生效)
PATH 中 node 路径:            /d/源码开发/JY-OS/prototypes/.tools/node24/node-v24.22.3-win-x64/node
```

注：首次记录时 PATH 未正确前置（仍解析到 WorkBuddy 的 v22.22.2），经 `hash -r` + 前置隔离目录后修正为上表 Node24 值。

## 3. 版本锁定文件

- 根目录 `.nvmrc` = `24.22.3`
- 根目录 `.node-version` = `24.22.3`
- `prototypes/desktop-shell-spike/package.json` 新增 `"packageManager": "pnpm@12.23.0"`
- 单一 lockfile：`pnpm-lock.yaml`（未重复维护冲突声明）。

## 4. Node24 下复跑结果

| 步骤 | 命令 | 退出码 | 结果 |
|---|---|---|---|
| install | `corepack pnpm install --frozen-lockfile` | 0 | Lockfile up to date, Done in 86ms |
| typecheck | `corepack pnpm exec tsc --noEmit -p tsconfig.json` | 0 | 无错误 |
| lint | `corepack pnpm exec oxlint src` | 0 | 0 warnings / 0 errors |
| make | `pnpm make`（PATH 含 corepack shim，ELECTRON_MIRROR=npmmirror） | 0 | 四目标构建 + Windows zip 成功 |

产物：`out-node24/make/zip/win32/x64/JYOS-Desktop-Spike-win32-x64-0.0.1.zip` = 158,535,454 bytes。

## 5. 备注

- `electron` 进程内 `process.versions.node` 未在 R1-01 中单独采集（裁决 2.1 指出 Electron 45.5.0 内嵌 Node 24.22.3，与主机 Node 24.22.3 主版本一致）；Electron 内嵌版本属官方声明，未在本轮从 renderer 读取。列为未完成细节。
- 复跑 make 时需把 corepack shim 目录加入 PATH（隔离 Node24 目录未自带 pnpm shim）；shim 仅为启动器，pnpm 版本由 packageManager 字段锁定为 12.23.0。
