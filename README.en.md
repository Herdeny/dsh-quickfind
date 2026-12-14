# DSH Quickfind

[![Latest release](https://img.shields.io/github/v/release/Herdeny/dsh-quickfind?label=release)](https://github.com/Herdeny/dsh-quickfind/releases/latest)
[![Tests](https://github.com/Herdeny/dsh-quickfind/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/Herdeny/dsh-quickfind/actions/workflows/test.yml)
![macOS, Windows and Linux](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-2563eb)
[![MIT License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

[简体中文](README.md) · [Download](https://github.com/Herdeny/dsh-quickfind/releases/latest) · [Install](#install)

**Find old chats without remembering the exact words.** Quickfind is a local search plugin for the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) desktop and local Web interfaces.

![Quickfind demo: highlight and navigate matches inside one chat, then search titles, messages, and related conversations](docs/images/quickfind-demo.en.gif)

*Fictional chats in the demo: Cmd+F moves between matches; Cmd+Option+Shift+F opens global search to find an earlier conversation about wording an email.*

## What it does

- **Find inside a chat.** Use `Cmd+F` / `Ctrl+F` or the magnifier in the chat header. Type to highlight and jump to the first match; use `Enter` / `Shift+Enter` to move between matches, or `Esc` or a click outside to dismiss. The find bar can load older messages.
- **Search across chats.** Click the magnifier beside the DeepSeek wordmark or press `Cmd+Option+Shift+F` (`Ctrl+Alt+Shift+F` in Windows / Linux desktop shells). Search titles and messages together, with highlighted snippets and workspace names. The empty search box shows recent chats; use the arrow keys and Enter to open one.
- **Find through typos.** Missing a letter or swapping two characters doesn't have to stop your search. Try `meting` to find `meeting`.
- **Search by intent or meaning.** Local intent matching and an offline BGE model find related conversations even when the wording differs. For example, “how do I ask without sounding pushy” finds an earlier chat about softening an email.
- **Pinyin search.** In global search, use `huiyijilu` or `hyjl` to find 会议记录 (meeting notes). In-chat Find also supports single-character pinyin, such as `zhou` for 周. Global pinyin search matches at least two Chinese characters.

## Why use Quickfind?

- **Quick to respond.** Exact matches appear first. Open a result while offline semantic matches are still being added.
- **Lightweight and built in.** Search with familiar shortcuts or magnifiers. No extra app, background service, or separate model download.
- **Your chats stay on your device.** Quickfind does not upload chats or queries and doesn't require an extra API key.

## Install

Download the `dsh-quickfind-*.tgz` package from the [latest release](https://github.com/Herdeny/dsh-quickfind/releases/latest). Replace the example path below with the downloaded file. Supports compatible 0.2.x releases starting at 0.2.2-rc.5, and 0.3.0-rc.1. Other 0.3 builds have not been verified.

| Platform | Install profile | Search shortcuts and controls |
| --- | --- | --- |
| macOS native Desktop | `desktop` | `Cmd+F` finds in chat; `Cmd+Option+Shift+F` opens global search |
| Windows native Desktop | `desktop` | `Ctrl+F` finds in chat; `Ctrl+Alt+Shift+F` opens global search |
| Linux local Web | `web` | Use the two magnifiers; the browser keeps `Ctrl+F` |

**macOS**: Run in a terminal:

```sh
dsh plugin --profile desktop add "$HOME/Downloads/downloaded-filename.tgz"
```

If `dsh` is not on PATH, replace it with `"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"`. Fully quit with `Cmd+Q`, then reopen DSH.

**Windows**: Run in PowerShell:

```powershell
dsh plugin --profile desktop add "$HOME/Downloads/downloaded-filename.tgz"
```

If `dsh` is not on PATH, use the [launcher bundled with the official Desktop app](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.5/apps/desktop/README.md): replace `dsh` with `& "<DSH install folder>\resources\runtime\cli\bin\dsh.cmd"`. Quit DSH from the system tray and reopen it; closing the main window may only hide it.

**Linux**: Set up the [official DSH CLI](https://github.com/deepseek-ai/deepseek-harness#run-from-npm), install into the `web` profile and start the local interface:

```sh
dsh plugin --profile web add "$HOME/Downloads/downloaded-filename.tgz"
dsh web
```

Open the local URL shown by DSH. The sidebar magnifier opens global search; the chat-header magnifier finds text in the current chat. A Linux desktop wrapper using the same DSH client can try the `desktop` profile and the Windows key bindings; third-party wrappers are not verified.

**Verification:** On official macOS Desktop 0.3.0-rc.1, an isolated profile verified the sidebar entry, global shortcut, in-chat Find, pinyin, offline semantic search, and opening results at their matched text. The same Web runtime was checked for message search and rejection of unauthenticated requests. Windows and Linux go through CI for search code and packaging; native windows have not been tested on-device.

## Privacy and search scope

Search runs locally. Quickfind uses DSH’s authenticated local search channel. Its additional index stays in memory, and it does not send messages or queries to a remote service or download a model at runtime.

- Exact queries use DSH’s built-in message index. The additional index covers up to 500 recent conversations and 180 text messages per conversation. Semantic search checks up to 1,400 representative passages.
- Opening a global result starts Find inside that chat. If a phrase occurs more than once, it can land on a different occurrence from the snippet.
- The model warms up in the background on first use.

## Development and feedback

Requires Node.js 22.19+. The model and runtime are bundled; no dependency installation is needed to build or test.

```sh
npm run build
npm run check
npm test
npm pack
```

See the [development notes (Chinese)](docs/development.md) for verified host contracts, cache behavior and test coverage.

When [reporting an issue](https://github.com/Herdeny/dsh-quickfind/issues/new/choose), use a fictional example and omit accounts, private conversations, and credentials.

## License

Code: [MIT](LICENSE). For model and runtime licenses, see [third-party assets](vendor/SOURCES.md). Quickfind is an independent project, not an official DeepSeek product.
