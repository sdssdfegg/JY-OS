# R1-06 Electron 二进制镜像下载校验证据

- 日期：2026-11-26
- 结论：第三方镜像下载的文件与 Electron 官方校验清单**字节级一致**（PASS）

## 1. 来源性质声明

- 实际使用的下载源：**第三方镜像 npmmirror**，URL：
  `https://npmmirror.com/mirrors/electron/45.5.0/electron-v45.5.0-win32-x64.zip`
- **不是 Electron 官方下载源**。仅作为一次性加速手段（GitHub 官方直连约 19KB/s，15 分钟仅 17MB；镜像 19 秒完成）。
- 以后切换任何二进制下载源必须保留同等 SHA-256 校验。

## 2. 官方校验清单来源

- 来源：Electron 官方 npm 包 `electron@45.5.0` 自带的 `checksums.json`；该文件由 Electron 发布流程生成，与官方发布工件对应。
- 本地路径：`prototypes/desktop-shell-spike/node_modules/electron/checksums.json`
- 官方发布页（裁决提供）：<https://releases.electronjs.org/release/v45.5.0>
- 官方期望 SHA-256（条目 `electron-v45.5.0-win32-x64.zip`）：
  `20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd`

## 3. 实际下载与校验

命令（[本机实测]，2026-11-26）：

```bash
curl -fsSL -o electron-v45.5.0-win32-x64.zip \
  "https://npmmirror.com/mirrors/electron/45.5.0/electron-v45.5.0-win32-x64.zip"
sha256sum electron-v45.5.0-win32-x64.zip
```

输出：

```text
CURL_EXIT=0
actual  = 20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd
expected= 20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd
SHA256_MATCH
size    = 158528093 bytes
```

## 4. 结论

镜像下载文件与官方期望 SHA-256 完全一致，二进制内容可信；校验通过。临时 zip 不纳入版本控制与交付包，校验后保留在项目隔离目录外（按交付规范不提交大型安装包）。
