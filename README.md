# DSH Quickfind

[English](README.en.md) · [下载安装包](https://github.com/Herdeny/dsh-quickfind/releases/latest)

一个独立开发的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 桌面插件：在当前会话查找文字，也能在全局按关键词、错字或语义找以前的聊天。搜索和模型推理都在本机完成。

- **会话内查找**：按 `⌘F` / `Ctrl+F`，或点会话右上角的放大镜。输入后滚到第一处命中；`Enter` / `Shift+Enter` 切换；`Esc` 或点外部关闭。还没加载的消息可用查找条上的「加载更早消息」。
- **全局搜索**：点侧栏顶部 DeepSeek 标识右侧的放大镜，或按 `⌘⌥⇧F`（其他平台：`Ctrl+Alt+Shift+F`）。搜索结果显示标题、正文片段和工作区；↑↓ 选择，回车打开。打开正文结果后会尝试载入附近历史并在会话里查找命中词；**相同词反复出现时，暂不保证直达原命中的那条消息**。
- **本地语义**：原词结果先显示，离线 BGE 中文模型随后补充。比如搜「如何让程序运行更快」，也能找到「减少重复计算可以加速执行」。相关性不足时收敛结果，不拿相似但无关的片段凑数。

## 安装

已在 macOS 的 DSH 0.2.2-rc.5 上验证。依赖 DSH 的客户端扩展及聊天渲染接口；其他平台或版本尚未完整验收。

1. 从 [GitHub Releases](https://github.com/Herdeny/dsh-quickfind/releases/latest) 下载 `dsh-quickfind-0.4.0.tgz`。
2. 在终端执行（如保存到了其他位置，请替换文件路径）：

   ```sh
   dsh plugin --profile desktop add "$HOME/Downloads/dsh-quickfind-0.4.0.tgz"
   ```

   如果 macOS 没有在 PATH 上找到 `dsh`，使用桌面应用自带的命令：

   ```sh
   "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
     plugin --profile desktop add "$HOME/Downloads/dsh-quickfind-0.4.0.tgz"
   ```

3. 完全退出 DSH（macOS：`⌘Q`），再重新打开。若另一个插件占用了 `⌘F`，可以在 DSH 里调整绑定；放大镜入口仍然可用。

## 隐私与范围

插件复用 DSH 已认证的本机搜索通道。额外索引仅在内存中保存，从用户与助手的文本正文构建，不上传聊天或搜索词，不在运行时下载模型。首次语义搜索会进行后台预热。

本地扩展匹配最多覆盖最近 500 个会话、每会话最后 180 条文本，且受内存上限约束；向量检索最多扫描 1,400 个代表片段。原词匹配仍会向 DSH 自带的正文索引查询。搜索准确率会随输入和语料变化。

## 开发

需要 Node.js 22.19+。仓库包含本地模型和推理依赖，无需 `npm install` 即可构建与测试。

```sh
npm run build
npm run check
npm test
npm pack
```

推荐用临时 DSH 配置和合成会话测试；报告问题时请勿上传包含账号、聊天原文或密钥的日志。

## 许可

项目代码采用 [MIT](LICENSE)。模型与推理运行时保留原始许可，见 [第三方资产清单](vendor/SOURCES.md)。本项目与 DeepSeek 无官方隶属关系。
