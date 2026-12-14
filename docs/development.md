# 开发与接口核实

本轮接口核实基于本机安装的 DSH **0.2.2-rc.5**，读取应用 `app.asar` 内随包提供的源码和客户端实现。未修改 DSH 安装文件或真实会话。

## 索引刷新

`@deepseek-ai/dsh-session-query/src/types.ts` 的 `SessionRecord` 提供 `header`、`live`、`persisted` 和可选的 `formatStatus`；它没有 `updatedAt` 或 `lastEventSeq`。`SessionHeader` 是不可变的创建元数据，其 `version` 表示存储格式版本，不能用于判断正文变化。

驻留会话通过 `ctx.sessions.get(id)` 获取；`@deepseek-ai/dsh-session/src/index.ts` 的公开 `Session.seq` 是下一事件的序号，等于只追加日志的长度。索引同时比较会话对象和 `seq`，因此正文未变时复用条目，同一 ID 的会话对象被替换时重新读取。`session/event` 失效通知仍强制刷新对应条目。

非驻留会话没有经过核实的轻量变更标记，保留 45 秒过期后重新读取的兜底；列表检查间隔为 20 秒，实际重读在后续查询触发检查时发生。扫描上限按宿主返回的会话顺序分配，新处理的会话优先，尚未处理的旧缓存只占剩余额度。

## 加载更早消息

`@deepseek-ai/dsh-api-session-controller/lib/types/client/sessions/session.js` 的 `loadOlder()` 请求并消费一页历史。分页大小由 DSH 控制。旧客户端缺少此方法时，仍回退到 `loadThrough(0)`，该路径可能加载全部历史。

该实现可能捕获请求错误后正常结束 Promise，并在 `session.getSnapshot().historyLoadStatus` 中报告 `error`。查找条同时检查这个状态和抛出的异常；成功重试后清除错误提示。

## 构建与验证

`src/ui.js` 是浏览器入口，`client.js` 是需一并提交的生成文件。修改客户端源码后运行 `npm run build`。构建器为各模块建立独立作用域，校验显式导入导出，并对不支持的语法报错；它只处理本项目使用的模块语法。代码沿用现有排版，编辑器基础配置见 `.editorconfig`。

```sh
npm run build
npm run check
npm test
npm run smoke:pack
```

自动测试覆盖真实离线模型、缓存与失效、扫描预算、客户端事件和分页错误处理；客户端测试使用模拟宿主。安装包测试会在含中文的临时路径中安装并运行打包产物。本轮尚未重新进行真实 DSH 桌面窗口的快捷键、流式高亮和分页操作验收。

## DSH 0.3.0-rc.1（Quickfind 0.5.4）

宿主 Cordis 会拒绝未声明的服务访问。Quickfind 启动时就用 `ctx.sessions` 读取驻留会话的序号；因此必须和 `connection`、`sessionQuery` 一样显式声明 `sessions`，否则客户端入口可见，但正文搜索路由不会注册。宿主契约测试加了一层服务访问检查，覆盖路由挂载。

兼容范围仍保留原有 0.2.x，只额外开放已验证的 0.3.0-rc.1，不提前承诺后续候选版。官方 macOS Desktop 在相互隔离的配置中拒绝了 0.5.3，并接受了 0.5.4；使用虚构会话验证了侧栏入口、全局快捷键、拼音、离线语义、结果跳转和 ⌘F 命中。官方 0.3 Web 的正文搜索也通过了精确、拼音和语义查询检查，且未经认证的请求被拒绝。本轮未测试真实导入流程或 Windows/Linux 的原生窗口。
