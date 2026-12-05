# DSH Quickfind

[![Latest release](https://img.shields.io/github/v/release/Herdeny/dsh-quickfind?label=release)](https://github.com/Herdeny/dsh-quickfind/releases/latest)
[![Tests](https://github.com/Herdeny/dsh-quickfind/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Herdeny/dsh-quickfind/actions/workflows/test.yml)
![Verified on macOS with DSH 0.2.2-rc.5](https://img.shields.io/badge/verified-macOS%20%7C%20DSH%200.2.2--rc.5-2563eb)
[![MIT License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

[简体中文](README.md) · [Download](https://github.com/Herdeny/dsh-quickfind/releases/latest) · [Install](#install)

**Find old chats without remembering the exact words.** Quickfind is a local search plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Desktop.

![Quickfind demo: highlight and navigate matches inside one chat, then search titles, messages, and related conversations](docs/images/quickfind-demo.en.gif)

*Fictional chats in the demo: Cmd+F moves between matches; Cmd+Option+Shift+F opens global search to find an earlier conversation about wording an email.*

## What it does

- **Find inside a chat.** Use `Cmd+F` / `Ctrl+F` or the magnifier in the chat header. Type to highlight and jump to the first match; use `Enter` / `Shift+Enter` to move between matches, or `Esc` or a click outside to dismiss. The find bar can load older messages.
- **Search across chats.** Click the magnifier beside the DeepSeek wordmark or press `Cmd+Option+Shift+F` (`Ctrl+Alt+Shift+F` on Windows / Linux). Search titles and messages together, with highlighted snippets and workspace names. The empty search box shows recent chats; use the arrow keys and Enter to open one.
- **Find through typos.** Missing a letter or swapping two characters doesn't have to stop your search. Try `meting` to find `meeting`.
- **Search by intent or meaning.** Local intent matching and an offline BGE model find related conversations even when the wording differs. For example, “how do I ask without sounding pushy” finds an earlier chat about softening an email.
- **Pinyin search (development build).** In global search, use `huiyijilu` or `hyjl` to find 会议记录 (meeting notes). In-chat Find also supports single-character pinyin, such as `zhou` for 周. This feature is not yet in the public download.

## Why use Quickfind?

- **Quick to respond.** Exact matches appear first. Open a result while offline semantic matches are still being added.
- **Lightweight and built in.** Search with familiar shortcuts or magnifiers. No extra app, background service, or separate model download.
- **Your chats stay on your device.** Quickfind does not upload chats or queries and doesn't require an extra API key.

## Install

Verified on macOS with DeepSeek Harness Desktop 0.2.2-rc.5.

1. Download the `dsh-quickfind-*.tgz` package from the [latest release](https://github.com/Herdeny/dsh-quickfind/releases/latest).
2. In a terminal, replace `downloaded-filename.tgz` with your actual filename and adjust the folder if needed:

   ```sh
   dsh plugin --profile desktop add "$HOME/Downloads/downloaded-filename.tgz"
   ```

   On macOS, if `dsh` is not on your PATH, use the command bundled with the desktop app:

   ```sh
   "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
     plugin --profile desktop add "$HOME/Downloads/downloaded-filename.tgz"
   ```

3. Fully quit and reopen DSH (`Cmd+Q` on macOS).

## Privacy and search scope

Search runs locally. Quickfind uses DSH’s authenticated local search channel. Its additional index stays in memory, and it does not send messages or queries to a remote service or download a model at runtime.

- Exact queries use DSH’s built-in message index. The additional index covers up to 500 recent conversations and 180 text messages per conversation. Semantic search checks up to 1,400 representative passages.
- Opening a global result starts Find inside that chat. If a phrase occurs more than once, it can land on a different occurrence from the snippet.
- Other platforms and DSH versions are not fully tested. The model warms up in the background on first use.

## Development and feedback

Requires Node.js 22.19+. The model and runtime are bundled; no dependency installation is needed to build or test.

```sh
npm run build
npm run check
npm test
npm pack
```

When [reporting an issue](https://github.com/Herdeny/dsh-quickfind/issues/new/choose), use a fictional example and omit accounts, private conversations, and credentials.

## License

Code: [MIT](LICENSE). For model and runtime licenses, see [third-party assets](vendor/SOURCES.md). Quickfind is an independent project, not an official DeepSeek product.
