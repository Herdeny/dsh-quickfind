# DSH Quickfind

[简体中文](README.md) · [Download](https://github.com/Herdeny/dsh-quickfind/releases/latest)

Local, keyboard-first conversation search for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Desktop. Search the open conversation or find older chats with keywords, typo-tolerant matching, and offline semantic retrieval.

- **Within a chat:** Press `Cmd/Ctrl+F` or click the magnifier in the chat header. Typing scrolls to the first match. Use `Enter` / `Shift+Enter` for the next or previous match, and `Esc` to dismiss. Load older messages from the find bar if needed.
- **Across chats:** Click the magnifier beside the DeepSeek wordmark or press `Cmd/Ctrl+Alt+Shift+F`. Results show titles, snippets, and workspace names. Use the arrow keys and `Enter` to open a result. Selecting a snippet opens Find in the conversation; repeated phrases can still take you to a different occurrence.
- **Offline by default:** Exact results appear first. The bundled BGE model then adds high-confidence matches. The additional index stays in memory; the plugin does not send chat text or queries to external services.

## Install

Tested on macOS with DSH Desktop 0.2.2-rc.5. Other platforms and versions are not yet fully tested.

Download `dsh-quickfind-0.4.0.tgz` from [GitHub Releases](https://github.com/Herdeny/dsh-quickfind/releases/latest), then run, adjusting the path if needed:

```sh
dsh plugin --profile desktop add "$HOME/Downloads/dsh-quickfind-0.4.0.tgz"
```

On macOS, if `dsh` is not on your PATH, use:

```sh
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  plugin --profile desktop add "$HOME/Downloads/dsh-quickfind-0.4.0.tgz"
```

Fully quit and reopen DSH to load the plugin. The local text extension covers at most 500 recent conversations, up to 180 messages per conversation, within an overall memory limit. Semantic search samples up to 1,400 passages. Exact queries also use DSH's own index.

## Develop

Node.js 22.19+. The model and runtime are bundled; no dependency installation is needed to build or test.

```sh
npm run build
npm run check
npm test
npm pack
```

Use synthetic sessions in an isolated DSH profile when testing or reporting issues.

## License

Project code: [MIT](LICENSE). For bundled model/runtime licenses and provenance, see [third-party assets](vendor/SOURCES.md). This is an independent community project, not an official DeepSeek product.
