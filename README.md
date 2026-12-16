<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/wordmark-dark.svg">
    <img src="docs/media/wordmark.svg" width="390" alt="Open Skydive">
  </picture>
</p>

<p align="center">
  <a href="https://huggingface.co/spaces/Valen-Team/Open-Skydive"><img src="https://img.shields.io/badge/HF_Space-Open_Skydive-FFD21E?style=flat&amp;logo=huggingface&amp;logoColor=white&amp;labelColor=1E232C" alt="Hugging Face Space: Open Skydive"></a>
  <a href="https://valen-team.github.io/open-skydive/demo/"><img src="https://img.shields.io/badge/Online_Demo-Try_in_Browser-00866F?style=flat&amp;labelColor=1E232C" alt="Try online in browser"></a>
  <a href="https://github.com/Valen-Team/open-skydive/releases/latest"><img src="https://img.shields.io/github/v/release/Valen-Team/open-skydive?style=flat&amp;color=3964FE&amp;labelColor=1E232C" alt="Latest release"></a>
  <a href="#download"><img src="https://img.shields.io/badge/Platforms-macOS%20%7C%20Windows%20%7C%20Linux-3964FE?style=flat&amp;labelColor=1E232C" alt="macOS, Windows and Linux"></a>
  <a href="#mcp"><img src="https://img.shields.io/badge/MCP-Claude_Code%20%7C%20Codex%20%7C%20Cursor-3964FE?style=flat&amp;labelColor=1E232C" alt="MCP server for Claude Code, Codex and Cursor"></a>
  <a href="https://github.com/Valen-Team/open-skydive/actions/workflows/ci.yml"><img src="https://github.com/Valen-Team/open-skydive/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-555555?style=flat&amp;labelColor=1E232C" alt="Apache 2.0"></a>
</p>

<p align="center"><strong>Open-source, cross-platform alternative to OpenAI Skydive.</strong><br>Control and annotate your desktop by voice or text on macOS, Windows and Linux — with keyless Valen-Decision grounding, offline Mandarin &amp; English speech, MCP support and click approval.</p>

<p align="center"><b>English</b> · <a href="README.zh-CN.md">简体中文</a> &nbsp; · &nbsp; <a href="https://huggingface.co/spaces/Valen-Team/Open-Skydive"><b>HF Space</b></a> · <a href="https://valen-team.github.io/open-skydive/demo/"><b>Try online</b></a> · <a href="#comparison">Comparison</a> · <a href="#download">Download</a> · <a href="#mcp">MCP</a> · <a href="#first-run">Quick start</a> · <a href="docs/getting-started.md">Setup guide</a> · <a href="#privacy">Models &amp; privacy</a> · <a href="https://valen-team.github.io/open-skydive/">Docs</a></p>

<p align="center">
  <a href="docs/media/voice-takeover.mp4?raw=true"><img src="docs/media/voice-takeover.gif" width="720" alt="A spoken request selects the morning slot after approval. A pointer click pauses the save when registration reaches 18."></a>
  <br><strong>“Click morning slot.” Twelve seats, eighteen guests. Take over before the agenda is saved.</strong>
  <br><a href="docs/media/voice-takeover.mp4?raw=true">▶ Watch with sound · 14 s</a> &nbsp;·&nbsp; Edited X11 recording · Synthetic speech · Scripted approval and takeover
</p>

<a id="comparison"></a>

## Why Open Skydive

- **Zero-key visual grounding built in**: Uses [Valen-Decision](https://github.com/Valen-Team/Valen) (`valen-2b`, free default API) to locate icons and controls, score action risk in a single forward pass, and verify post-action changes — no API key or subscription required.
- **Cross-platform & open source**: Apache 2.0 on macOS, Windows and Linux — no ChatGPT Pro wall or regional lock.
- **MCP Server for coding agents**: Connect **Claude Code**, **Codex** or **Cursor** via `node desktop/mcp.mjs` to observe screens, locate UI elements, draw live annotations, and trigger approved desktop actions.
- **Offline bilingual speech & local shortcuts**: Optional ~134 MB Mandarin/English Sherpa-ONNX speech pack plus local Tesseract OCR and instant on-device shortcuts.
- **Human-in-the-loop by default**: Guide-only annotation mode, pre-click review (always enforced on high-risk actions), instant pointer takeover, and double-`Esc` exit.

| Capability | OpenAI Skydive | Open Skydive |
| --- | --- | --- |
| Open source & license | Proprietary | **Apache 2.0** |
| Platforms | macOS only | **macOS, Windows, Linux (X11)** |
| Access & pricing | ChatGPT Pro / Business Premium; region-gated | **Free, self-hosted, works anywhere** |
| Zero-key visual mode | Requires Pro plan | **Built-in Valen-Decision free API (`bbox` + risk gate)** |
| Bring your own model | OpenAI only | **Valen-Decision, DeepSeek, Gemini Live, OpenAI, compatible APIs or offline** |
| Offline bilingual speech | Cloud streaming | **Local Mandarin & English (Sherpa-ONNX)** |
| MCP for coding agents | No | **Yes (`open-skydive-mcp` for Claude Code, Codex, Cursor)** |
| Guide-only & takeover | Interruption / takeover | **Click-through Guide mode + risk-gated review + pointer takeover + `Esc ×2`** |

<a id="download"></a>

## Download

**v0.4.0** includes Moon Beat, guided speech pack installation and a model connection test. Choose one installer and download its matching `.sha256` file from [Releases](https://github.com/Valen-Team/open-skydive/releases).

| Platform | Get v0.4.0 | What to expect |
| --- | --- | --- |
| macOS · Apple silicon | [DMG](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/Open-Skydive-0.4.0-mac-arm64.dmg) · [PKG](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/Open-Skydive-0.4.0-mac-arm64.pkg) | Drag the app into Applications or use the package installer. Ad hoc app signature only. No Apple notarization. |
| Windows · x64 | [EXE](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/Open-Skydive-0.4.0-windows-x64.exe) | Installs for the current user. Unsigned. Archive and x64 binaries checked. Installation and control have not been tested on Windows. |
| Linux · x64 | [Debian / Ubuntu](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/open-skydive_0.4.0_amd64.deb) · [Portable](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/open-skydive-linux-x64.tar.gz) | Unsigned. Use X11 for desktop control. On Wayland, use the practice canvas. |

[SHA-256 checksums](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/SHA256SUMS.txt) · [Verification, permissions and installation](docs/packaging.md) · [Build from source](#build)

We tested setup, the practice canvas and annotations in the apps extracted from the Mac PKG and both Linux packages. Linux tests used an isolated X11 display. Mac and Windows desktop control remains experimental. Keep system protections on if a download is blocked.

<a id="first-run"></a>

## First steps

**Already installed Open Skydive?** [Follow the illustrated setup guide](docs/getting-started.md) for offline speech, a connection test and your first desktop action.

[Watch one sentence change the poster · 13 s](docs/moon-beat/one-sentence.mp4?raw=true) · [DeepSeek in an external editor · 8.7 s](docs/moon-beat/vision-date.mp4?raw=true) · [Download the editable poster](docs/moon-beat/one-sentence.excalidraw)

1. **Make the show poster (zero download).** Open the **[online interactive canvas](https://valen-team.github.io/open-skydive/demo/)** directly in your browser (or open the app / downloaded [single-file canvas](docs/open-skydive.html)) and select **♫ Moon Beat → Poster**. Enter `Make the poster butter yellow, move the date to August 24, and put the sticker on the record`. Check **08.24**, then click **Export**. Try Music and Seats too — no account, key or desktop permissions required.
2. **Point something out.** In the desktop app, choose **Control desktop**, select part of your primary display if you want a region, enable **Guide only** in the settings drawer and click **Apply**. Try `mark 500,500 Center` to circle the middle of the selection.
3. **Control a browser.** Open the [illustrated field guide from the recording](docs/field-guide.html) in your browser. Choose **Control desktop** with **Local commands** and turn off **Guide only**. Try `find then type "Sunset Ridge"`. Review the shortcut and text separately. The clip’s final `circle "17:40"` also needs **Find labels with local OCR** and Tesseract.

**Take over** by moving the pointer during execution or clicking outside the bar during review. Press **Esc twice within one second** to exit desktop control. Stopping cannot undo input already delivered.

<a id="workflows"></a>

## More desktop recordings

<p align="center">
  <a href="docs/media/chromium-search.mp4"><img src="assets/chromium-search.gif" width="920" alt="Find “Sunset Ridge” in Chromium and circle the 17:40 meeting time"></a>
  <br><strong>Find “Sunset Ridge” in Chromium and circle the 17:40 meeting time</strong>
  <br><a href="docs/media/chromium-search.mp4">▶ Watch at 1× · 10 s</a> &nbsp;·&nbsp; Local commands · Two approvals · No model calls
</p>

<table>
  <tr>
    <td width="50%" valign="top"><a href="https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/quotes-en.mp4"><img src="docs/media/quotes-en.gif" width="440" alt="Compare quotes across windows"></a><br><a href="https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/quotes-en.mp4"><strong>▶ Compare quotes across windows · 25 s</strong></a><br>Check four suppliers against a two-day deadline and a $400 limit. The draft shows eight Cedar kits at $45 each plus $27 delivery.</td>
    <td width="50%" valign="top"><a href="https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/workshop-en.mp4"><img src="docs/media/workshop-en.gif" width="440" alt="Change a booking before saving"></a><br><a href="https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/workshop-en.mp4"><strong>▶ Change a booking before saving · 26 s</strong></a><br>A voice selects the morning workshop. Six more people join, so the operator interrupts the save and switches to the 30-seat evening session.</td>
  </tr>
</table>

These three recordings use sample data and scripted approvals on an isolated Linux X11 desktop. The first runs Chromium in a separate process on a local page and checks the native Find result and annotation position. The quote task uses OCR and DeepSeek. The booking uses synthetic speech. Both previews in the table play at 2×. Click either for the full clip.

[Browser recorder](tools/demo-native.mjs) · [Full quote desktop](https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/quotes-full.mp4) · [Full booking desktop](https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/workshop-full.mp4) · [Verification](docs/testing.md)

<p align="center">
  <a href="docs/moon-beat/moon-beat.mp4?raw=true"><img src="docs/moon-beat/preview.gif" width="672" alt="Switch on Rave by voice, edit a poster in Excalidraw and select three seats together"></a>
  <br><strong>MOON BEAT · Build a beat, edit the poster and make room for one more friend</strong>
  <br><a href="docs/moon-beat/moon-beat.mp4?raw=true">▶ Watch with sound · 35 s</a> &nbsp;·&nbsp; Synthetic Mandarin speech · Edited desktop recordings
</p>

<p align="center">
  <strong>Full speed</strong> &nbsp; <a href="docs/moon-beat/music.mp4?raw=true">Voice controls</a> · <a href="docs/moon-beat/editor.mp4?raw=true">Poster edit</a> · <a href="docs/moon-beat/seats.mp4?raw=true">Seat change</a>
  <br><a href="docs/moon-beat/README.md">Try the samples and see how we recorded them</a>
</p>

<a id="local"></a>

## What got faster

| Scenario | Change | Measurement |
| --- | --- | --- |
| Local speech | Feed 20 ms audio frames and use 400 ms of trailing silence in Fast | [Five Mandarin replays](docs/benchmarks/speech04.json) matched Normal across modes. Three finalized 160 ms earlier in the audio stream. |
| Image uploads | Fast desktop planning without local OCR uses a smaller JPEG | Three test images used 34% fewer bytes in total. Model latency was not measured. |
| Fast clicks | Shorter X11 single-click timing with pointer checks intact | Median approval to click **59.1 → 25.9 ms**, 12/12 correct in both runs |
| Unchanged screens | Capture again and reuse OCR only on an exact image match | Same fixture, 278.7 ms for fresh OCR and 0.09 ms for reuse, excluding capture |
| Common requests | `could you scroll down please?`, `find on page`, `next tab` | Local desktop shortcuts skip the model request. Keys still require approval. |

The click, OCR and speech checks ran on isolated Linux X11 desktops. The click measurement excludes speech, model time and human decisions. [Data and reproduction steps](docs/performance.md)

<details>
<summary><b>Local shortcuts, speech and pointer speed</b></summary>

**Local shortcuts** is enabled by default for desktop control. In local mode or with a non-Realtime model selected, exact single commands such as `scroll down`, `new tab` and `mark 500,500` run locally without a model request. In Vision mode, `find then type "Sunset Ridge"` can also run locally. Review the shortcut and the text separately. With local OCR enabled, explicit quoted labels such as `circle "Save note"` can also run locally. Review rules and **Guide only** still apply.

Try placing the pointer over a scrollable page inside the selection. Submit `scroll down` with Enter, then send `a little more` as the next command within **15 seconds**. It scrolls a shorter distance in the same direction. Turn off **Settings → Local shortcuts** to disable this matching and follow-up. With a model enabled, unmatched requests may be sent to the provider. Choose **Local commands** to keep tasks offline.

**Voice is optional.** Return to **Practice canvas** in the desktop app and select **Settings → Download speech pack**. The installer downloads and verifies the [English and Mandarin speech model](https://github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models) (about 134 MB). It needs `curl` and `tar` with bzip2 support. Press the microphone to listen. In this source build, **Stop action** or Esc cancels the task and closes the microphone. Click the waveform to mute without issuing a new instruction.

**Try changing your mind mid-command.** Enable local OCR in desktop mode and say “Click Save note” with that button visible. A blue ring can appear while you speak if the partial transcript matches exactly one label. Changing the target clears the ring. The preview cannot click. Check the final approval separately. Gemini Live can use the installed speech pack for this local preview when cloud transcription arrives late. [How it works and how to test it](docs/performance.md#duplex-controls)

Muting local speech discards the current audio stream. The recognizer stays in memory for up to 45 seconds to speed up the next start.

**Settings → Pointer speed** also affects local speech. **Fast** uses a 400 ms trailing silence threshold. **Normal** and **Slow** use 550 ms. If a pause splits a sentence, switch back to **Normal**. These thresholds describe how the app detects the end of speech. Actual response time also depends on decoding, the chosen model and actions. [Performance checks and limits](docs/performance.md)

</details>

<details>
<summary><b>Try a desktop action with approval</b></summary>

1. **Mark a real window.** Open a test document. Choose **Control desktop → Select area** and drag around part of your primary display. Keep **Local commands**, turn on **Guide only** and enable desktop control. Try `mark 500,500`. Each axis runs from 0 to 1000 within your selection.
2. **Find a label.** To try `circle "Save note"`, make that label visible and enable **Find labels with local OCR**. This needs Tesseract on your PATH with English language data. For Chinese, also install Simplified Chinese data and set `SKYDIVE_OCR_LANG=eng+chi_sim` before launch.
3. **Approve an action.** Turn off **Guide only** and try `click "Save note"` in your test document. Verify the highlighted target before pressing **Approve**. Local commands can also run a sequence such as `click "Enter title" then type "Practical Color Theory"`.

**Check keyboard focus.** The selection limits desktop images, OCR and pointer targets. Keyboard input still goes to the focused window, which can be outside the selection. Without a selection, capture covers the primary display. On macOS, grant Accessibility for input, Screen Recording for capture and microphone access for speech only when needed.

Typing, keyboard shortcuts, drags, double-clicks, right-clicks and OCR clicks always require desktop approval. Leave **Skip review for ordinary clicks** off to review ordinary clicks too. For OCR clicks the app checks for a unique match again after moving the pointer. A missing, duplicated or displaced label can cancel the click. These checks can still miss a screen change.

For model-driven tasks, the app stops repeated nearby clicks and duplicate typing. It checks a fresh observation before accepting a completion after input. A changing clock or animation can also change the image, so verify important outcomes yourself.

After a pause, type a correction or choose **Resume**. Issue a fresh command after an interrupted click.

</details>

<a id="mcp"></a>

## Use from Claude Code, Codex and Cursor (MCP)

Open Skydive includes a zero-dependency stdio [MCP server](docs/mcp.md) (`desktop/mcp.mjs`, on `main` / run from source) so coding agents can see the screen, locate any icon or control via keyless Valen-Decision `bbox`, ask typed screen questions, draw live annotations, and dispatch approved desktop actions:

```sh
# Claude Code
claude mcp add open-skydive -- node /path/to/open-skydive/desktop/mcp.mjs
```

| Tool | What it does |
| --- | --- |
| `skydive_observe` | Capture the screen (or read a local image) + optional local Tesseract OCR labels |
| `skydive_locate` | Locate any UI icon/control via Valen-Decision `bbox` (free API, no key required) + optional live circle |
| `skydive_decide` | Ask 1–8 typed questions (`predicate`, `choice`, `score`, `bbox`) about the screen in one forward pass |
| `skydive_annotate` | Draw click-through `mark`, `arrow`, `draw`, or `clear` overlays without clicking |
| `skydive_act` | Validate or execute desktop actions / local commands (`dry-run` by default; `live: true` routes through the desktop approval gate) |
| `skydive_stop` | Immediately stop active desktop tasks and clear overlays |

See [docs/mcp.md](docs/mcp.md) for Codex, Cursor and live loopback bridge (`SKYDIVE_MCP_PORT` / `SKYDIVE_MCP_TOKEN`) setup.

<a id="privacy"></a>

## Connect a model and control what it receives

1. Choose **Connect model** in the desktop app. **Gemini Live** and **DeepSeek Vision** each need only their own API key. You can also choose OpenAI or a compatible service with a model ID and base URL.
2. Select **Test connection**. This sends a short text request or opens a Gemini Live session. It sends no audio or images and saves no key. The provider may charge for the check. A successful test does not verify image understanding.
3. By default, the connection lasts until you quit. For future launches, select **Remember with system encryption** if your system supports it. Choose **Use connection**. On Mac, select **Unlock saved connection** on subsequent launches. Saving or unlocking can prompt for access to the app’s own Keychain item. To work without Keychain, leave the box unchecked. Applying a session-only connection removes a previously saved connection.
4. Select the model under **Mode**. Read the destination and data notice before enabling it. A failed text request never switches to a screenshot model automatically.

| Mode | Data sent to the provider |
| --- | --- |
| Local commands | None. Optional OCR and local speech run on your computer. |
| Valen-Decision (`valen-2b`, free default, on `main`) | Sends screenshots and the current instruction to `https://api.valen-team.workers.dev` (or your `VALEN_API_URL`) for single-pass `bbox` grounding, gesture selection and risk scoring. No API key required on the default endpoint; high-risk clicks always require approval. |
| Gemini Live (experimental) | Sends task context and images to Google. With the mic enabled, local speech detection shares speech and brief surrounding audio. Desktop clicks require approval. Optional OCR checks the label locally. |
| DeepSeek Vision (`deepseek-flash`) | Sends screenshots, instructions and recent actions to DeepSeek. Speech is transcribed locally. |
| DeepSeek Flash (`deepseek-v4.1-flash`) | Instructions, recent history and text with positions from local OCR, or the canvas controls and text. Desktop use requires Tesseract. |
| Other model IDs via Responses | Instructions, recent history and a screenshot per decision. |
| OpenAI Realtime | Sends instructions and streams audio whenever the microphone is on, including silence. Screen images are sampled only during detected speech or an active task. Sampling pauses while awaiting approval. This mode connects directly to OpenAI. Live endpoint testing is pending. |

With the DeepSeek Flash text planner, including IDs with a four-digit suffix such as `deepseek-v4.1-flash-1017`, enable **Check task completion with a decision model** in Controls. After an action changes the visible state, the verifier receives the goal and current OCR text or canvas state. It can finish the task while the planner prepares the next step. A slow or inconclusive check leaves the planner in charge. The option is off by default. It uses Valen unless you configure `SKYDIVE_GOAL_DECIDER=jev` and `TYPESAFE_API_KEY` in the [launch environment](.env.example). Run `npm run test:dual-brain` for the [reproducible canvas demo](docs/testing.md).

OCR text can contain sensitive information. Use a trusted provider and test data. Providers may retain or bill requests. On X11, typing temporarily uses the clipboard and restores plain text when possible.

Expand the task summary for elapsed time, action counts and provider-reported token usage where available. The [in-memory report](src/activity.mjs) is separate from recent conversation history. **Forget history** clears that history. **Clear connection** removes the app's saved connection and restores the launch configuration, which may include environment credentials.

<a id="build"></a>

## Run from source and build

Use a graphical desktop, Node.js 22.12+ and npm. Keep optional platform dependencies enabled.

```sh
git clone https://github.com/Valen-Team/open-skydive.git
cd open-skydive
npm ci
npx install-electron
npm start
```

Use `npm run demo` for the browser canvas or `npm run build:demo` for the standalone HTML. `npm run voice:install` installs local speech. For launch-time configuration, see [`.env.example`](.env.example). Keep credentials out of version control and distributable files.

Run `npm test` for unit tests and `npm run test:desktop` on a graphical desktop. For browser tests, run `npx playwright-core install chromium` before `npm run test:ui`. Use a **private Xvfb display** for `npm run test:x11` and `npm run benchmark:x11` because they issue real input. [Testing details](docs/testing.md) · [Speech and desktop benchmarks](docs/performance.md)

<details>
<summary><b>Build an installer</b></summary>

The [installer builder](tools/build-installers.mjs) takes a target and an official Electron ZIP matching [package.json](package.json). Run the appropriate command from the checkout with the ZIP in the current directory. It checks the pinned checksum and writes installers and SHA-256 files to `out/`.

| Build host | Command |
| --- | --- |
| macOS with `codesign`, `pkgbuild` and `hdiutil` | `npm run package:installer -- darwin-arm64 electron-v45.7.0-darwin-arm64.zip` |
| Linux with `unzip` and NSIS (`makensis`) | `npm run package:installer -- win32-x64 electron-v45.7.0-win32-x64.zip` |
| Linux x64 with `unzip` and `dpkg-deb` | `npm run package:installer -- linux-x64 electron-v45.7.0-linux-x64.zip` |
| Linux x64 portable archive | `npm run package:linux` |

Cross-builds need the target's Koffi and Sherpa ONNX packages at the versions in the lockfile. Set `SKYDIVE_NATIVE_MODULES` to the directory containing those packages. Add `--check` after the ZIP to validate installer inputs without building. [Packaging details](docs/packaging.md)

The [session controller](src/session.mjs) rejects stale approvals and limits model tasks to 12 planning rounds and 36 actions. The [action protocol](src/actions.mjs) validates model output. Linux X11 has been tested on an isolated display. Treat macOS and Windows desktop control as experimental until verified on real systems.

</details>

[Earlier demos](https://github.com/Valen-Team/open-skydive/releases/tag/v0.2.0) · [Original benchmark](docs/benchmark.md)

## More from Valen Team

Open Skydive is one of the open-source projects of [Valen Team](https://github.com/Valen-Team), which works on fast decision models, recursive self-improvement (RSI) and agents.

- [Valen-Decision](https://github.com/Valen-Team/Valen) ([arXiv:2612.19976](https://arxiv.org/abs/2612.19976) · [HF Paper](https://huggingface.co/papers/2612.19976) · [Docs](https://valen-team.github.io/docs/)): multimodal System One decision models (0.8B to 27B) that return structured probabilities and bounding boxes in one forward pass.
- [Roller](https://github.com/Valen-Team/Roller) ([arXiv:2611.40591](https://arxiv.org/abs/2611.40591) · [HF Paper](https://huggingface.co/papers/2611.40591) · [Docs](https://valen-team.github.io/roller/)): reproducible agent trajectory collection, benchmark grading and SFT export across models and Harnesses.

Open Skydive is an independent implementation inspired by [OpenAI Skydive](https://openai.com/index/meet-skydive/). It has no affiliation with OpenAI. We used [REA](https://github.com/morluto/rea) to inspect public artifacts. [Evidence and limits](docs/observations.md)

## License

Open Skydive is licensed under the [Apache License 2.0](LICENSE). Bundled dependencies retain their own licenses.

## Community

### Join the WeChat group

Scan the code to join the **Open Skydive WeChat group**. Share a desktop task you completed by voice, trade tips or tell us what you’d like to see next.

<p align="center">
  <a href="docs/media/wechat-group.png"><img src="docs/media/wechat-group-compact.svg" width="172" height="172" alt="Scan with WeChat to join the Open Skydive group"></a>
  <br><sub>Scan before December 22, 2026. If the code has expired, please let us know in <a href="https://github.com/Valen-Team/open-skydive/issues">Issues</a>.</sub>
</p>

### Contributors

Thanks to everyone who writes code, improves the docs and tests desktop workflows. [View all contributors](https://github.com/Valen-Team/open-skydive/graphs/contributors)

<table>
  <tr>
    <td align="center"><a href="https://github.com/Liuziyu77"><img src="https://github.com/Liuziyu77.png?size=128" width="64" height="64" alt="Liuziyu77"><br><sub><b>Liuziyu77</b></sub></a></td>
    <td align="center"><a href="https://github.com/SYuan03"><img src="https://github.com/SYuan03.png?size=128" width="64" height="64" alt="SYuan03"><br><sub><b>SYuan03</b></sub></a></td>
    <td align="center"><a href="https://github.com/yuhangzang"><img src="https://github.com/yuhangzang.png?size=128" width="64" height="64" alt="yuhangzang"><br><sub><b>yuhangzang</b></sub></a></td>
  </tr>
</table>
