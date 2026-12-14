# DSH Quickfind

[![Latest release](https://img.shields.io/github/v/release/Herdeny/dsh-quickfind?label=release)](https://github.com/Herdeny/dsh-quickfind/releases/latest)
[![Tests](https://github.com/Herdeny/dsh-quickfind/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Herdeny/dsh-quickfind/actions/workflows/test.yml)
![macOS, Windows and Linux](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-2563eb)
[![MIT License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![开放插件市场](https://img.shields.io/endpoint?url=https%3A%2F%2Fdshopen.org%2Fbadge%2Fdsh-quickfind.json)](https://dshopen.org/zh/plugins/dsh-quickfind/)

[English](README.en.md) · [下载插件](https://github.com/Herdeny/dsh-quickfind/releases/latest) · [安装](#安装)

**不用记住原话，也能找回旧对话。** Quickfind 是为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 桌面端和本地 Web 界面开发的搜索插件。

![Quickfind 实操：会话内高亮并切换命中，随后全局查找标题、正文及语义相关的对话](docs/images/quickfind-demo.zh-CN.gif)

*使用虚构对话演示：按 ⌘F 切换会话内命中；按 ⌘⌥⇧F 打开全局搜索，找回之前润色邮件的对话。*

## 能做什么

- **会话内查找：** 按 `⌘F` / `Ctrl+F`，或点会话右上角的放大镜。输入后高亮并跳到第一处，`Enter` / `Shift+Enter` 切换，`Esc` 或点外部关闭。查找条还能加载更早消息。
- **全局搜索：** 点侧栏顶部 DeepSeek 标识右侧的放大镜，或按 `⌘⌥⇧F`（Windows 桌面：`Ctrl+Alt+Shift+F`；Linux 本地 Web 用放大镜）。标题和正文一起搜，结果带高亮片段和工作区。空搜索框显示最近聊天；按 ↑↓ 选结果，回车打开。
- **错字容错：** 关键词少打一个字母或顺序打反，不必重新输入。例如搜 `meting`，也能找到 `meeting`。
- **意图与语义匹配：** 用自己的话搜。插件结合本地意图匹配和离线 BGE 模型，找回字面不同、意思相关的对话。例如搜「怎么说才不显得在催人」，找回润色邮件的旧对话。
- **拼音搜索：** 全局可用 `huiyijilu` 或 `hyjl` 搜「会议记录」；会话内还支持搜 `zhou` 高亮「周」。全局拼音至少匹配两个汉字。

## 为什么用 Quickfind

- **反应快：** 原词命中先显示，不必等离线语义结果补齐，就能先打开找到的对话。
- **轻量便捷：** 快捷键与放大镜都在客户端里，不用另开工具、启动额外服务或单独下载模型。
- **聊天留在本机：** 不上传聊天和搜索词，不需要额外 API Key。

## 安装

先从 [最新 Release](https://github.com/Herdeny/dsh-quickfind/releases/latest) 下载对应的 `dsh-quickfind-*.tgz`。下文的文件路径替换成你实际下载的安装包。支持 DSH 0.2.2-rc.5 起的兼容 0.2.x 版本，以及 0.3.0-rc.1。尚未验证其他 0.3 版本。

| 平台 | 安装配置 | 快捷键和入口 |
| --- | --- | --- |
| macOS 原生桌面 | `desktop` | `⌘F` 会话内查找，`⌘⌥⇧F` 全局搜索 |
| Windows 原生桌面 | `desktop` | `Ctrl+F` 会话内查找，`Ctrl+Alt+Shift+F` 全局搜索 |
| Linux 本地 Web | `web` | 使用两个放大镜；浏览器的 `Ctrl+F` 不变 |

**macOS**：在终端运行：

```sh
dsh plugin --profile desktop add "$HOME/Downloads/实际文件名.tgz"
```

如果找不到 `dsh`，将命令开头换成 `"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"`。用 `⌘Q` 完全退出 DSH，再打开应用。

**Windows**：用 PowerShell 运行：

```powershell
dsh plugin --profile desktop add "$HOME/Downloads/实际文件名.tgz"
```

如果找不到 `dsh`，用 [官方桌面端自带的命令](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/apps/desktop/README.md)：把 `dsh` 替换为 `& "<DSH 安装目录>\resources\runtime\cli\bin\dsh.cmd"`。从系统托盘退出 DSH 后重新打开，只关闭窗口不一定会退出。

**Linux**：先准备 [官方 DSH CLI](https://github.com/deepseek-ai/deepseek-harness#run-from-npm)。在终端里安装到 `web` 配置，再启动本地界面：

```sh
dsh plugin --profile web add "$HOME/Downloads/实际文件名.tgz"
dsh web
```

打开终端给出的本地地址。点侧栏标识旁的放大镜全局搜索，点会话右上角的放大镜查找当前聊天。如果使用带同版 DSH 的 Linux 桌面封装，可试 `desktop` 配置和 Windows 一栏的快捷键；第三方封装不在实机验收范围内。

**验证范围：** 在官方 macOS Desktop 0.3.0-rc.1 的独立配置里验证了侧栏入口、全局快捷键、会话内查找、拼音、离线语义和结果跳转；同版 Web 宿主验证了正文搜索和未认证请求拒绝。Windows、Linux 的搜索逻辑和安装包由 CI 检查，尚未在原生窗口中验收。

## 隐私与搜索范围

搜索在本机执行。Quickfind 复用 DSH 已认证的本机搜索通道；额外索引仅保存在内存中，不上传聊天正文或搜索词，也不会在运行时下载模型。

- 原词匹配会查询 DSH 自带的正文索引。额外匹配覆盖最近最多 500 个会话，每会话最多 180 条文本；本地向量检索最多查看 1,400 个代表片段。
- 从全局结果打开会话时，Quickfind 会查找匹配词；同一词反复出现时，不一定跳到搜索片段对应的那一条。
- 首次语义搜索会在后台预热模型。

## 开发与反馈

需要 Node.js 22.19+。模型与运行时均随仓库提供，无需 `npm install` 即可构建与测试。

```sh
npm run build
npm run check
npm test
npm pack
```

接口核实依据、索引刷新策略和测试边界见[开发说明](docs/development.md)。

[报告问题](https://github.com/Herdeny/dsh-quickfind/issues/new/choose)时请使用虚构示例，不要上传账号、真实聊天记录或密钥。

## 许可

代码采用 [MIT](LICENSE)。模型与运行时许可见 [第三方资产清单](vendor/SOURCES.md)。本项目与 DeepSeek 无官方隶属关系。
