<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/wordmark-dark.svg">
    <img src="docs/media/wordmark.svg" width="390" alt="Open Skydive">
  </picture>
</p>

<p align="center">
  <a href="https://huggingface.co/spaces/Valen-Team/Open-Skydive?lang=zh"><img src="https://img.shields.io/badge/HF_Space-Open_Skydive-FFD21E?style=flat&amp;logo=huggingface&amp;logoColor=white&amp;labelColor=1E232C" alt="Hugging Face Space: Open Skydive"></a>
  <a href="https://valen-team.github.io/open-skydive/demo/"><img src="https://img.shields.io/badge/在线试玩-零下载打开-00866F?style=flat&amp;labelColor=1E232C" alt="零下载一键在线试玩"></a>
  <a href="https://github.com/Valen-Team/open-skydive/releases/latest"><img src="https://img.shields.io/github/v/release/Valen-Team/open-skydive?style=flat&amp;color=3964FE&amp;labelColor=1E232C" alt="最新版本"></a>
  <a href="#download"><img src="https://img.shields.io/badge/Platforms-macOS%20%7C%20Windows%20%7C%20Linux-3964FE?style=flat&amp;labelColor=1E232C" alt="macOS、Windows、Linux"></a>
  <a href="#mcp"><img src="https://img.shields.io/badge/MCP-Claude_Code%20%7C%20Codex%20%7C%20Cursor-3964FE?style=flat&amp;labelColor=1E232C" alt="支持 Claude Code、Codex、Cursor 的 MCP 服务"></a>
  <a href="https://github.com/Valen-Team/open-skydive/actions/workflows/ci.yml"><img src="https://github.com/Valen-Team/open-skydive/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-555555?style=flat&amp;labelColor=1E232C" alt="Apache 2.0"></a>
</p>

<p align="center"><strong>开源、跨平台的 OpenAI Skydive 替代实现。</strong><br>支持 macOS、Windows 与 Linux，用语音或文字控制桌面并实时画圈标注——内置免 Key 的 Valen-Decision 图标定位与风险门控、中英文离线语音及 MCP 服务。</p>

<p align="center"><a href="README.md">English</a> · <b>简体中文</b> &nbsp; · &nbsp; <a href="https://huggingface.co/spaces/Valen-Team/Open-Skydive?lang=zh"><b>HF Space</b></a> · <a href="https://valen-team.github.io/open-skydive/demo/"><b>在线试玩</b></a> · <a href="#comparison">特性对比</a> · <a href="#download">下载</a> · <a href="#mcp">MCP 接入</a> · <a href="#first-run">快速上手</a> · <a href="docs/getting-started.zh-CN.md">安装后指南</a> · <a href="#privacy">模型与隐私</a> · <a href="https://valen-team.github.io/zh-Hans/open-skydive/">文档</a></p>

<p align="center">
  <a href="docs/media/voice-takeover.mp4?raw=true"><img src="docs/media/voice-takeover.gif" width="720" alt="语音选中上午场，确认点击。报名人数增至 18 人，鼠标接管并暂停保存。"></a>
  <br><strong>“Click morning slot.” 上午场只有 12 个座位，报名人数涨到 18 人。保存前，点一下接管。</strong>
  <br><a href="docs/media/voice-takeover.mp4?raw=true">▶ 带声音看实录 · 14 秒</a> &nbsp;·&nbsp; Linux X11 实录剪辑 · 合成英语语音 · 脚本确认与接管
</p>

<a id="comparison"></a>

## 为什么选择 Open Skydive

- **内置免 Key 的 Valen-Decision 视觉模式**：默认直连 [Valen-Decision](https://github.com/Valen-Team/Valen/blob/main/README_zh.md)（`valen-2b` 免费接口），一次前向完成纯图标/按钮 `bbox` 定位、风险分级与动作后核验，无需填写 API Key 或订阅。
- **跨平台开源，无地区限制**：Apache 2.0 协议，覆盖 macOS、Windows 与 Linux，告别 ChatGPT Pro 订阅门槛与锁区限制。
- **原生 MCP 服务，接通 Coding Agent**：通过 `node desktop/mcp.mjs` 一行接入 **Claude Code**、**Codex**、**Cursor**，让 Agent 看屏、定位控件、实时画圈标注并在审批门控下操作桌面。
- **中英文离线语音 + 本地快捷指令**：可选 134 MB Sherpa-ONNX 离线中英文语音包、本地 Tesseract OCR 与零模型调用的常用桌面快捷指令。
- **默认人工可控**：支持「只标注，不操作」画圈教学模式、高危操作强制确认、动鼠标立刻接管、1 秒内连按两次 `Esc` 退出。

| 能力维度 | OpenAI Skydive | Open Skydive |
| --- | --- | --- |
| 开源协议 | 闭源商业功能 | **Apache 2.0 开源** |
| 支持平台 | 仅 macOS | **macOS、Windows、Linux (X11)** |
| 使用门槛 | ChatGPT Pro / Business Premium，部分地区受限 | **免费自托管，全球与国内均可使用** |
| 免 Key 视觉定位 | 需 Pro 订阅 | **内置 Valen-Decision 免费接口（`bbox` + 风险门控）** |
| 模型选择 | 仅限 OpenAI | **Valen-Decision、DeepSeek、Gemini Live、OpenAI、兼容接口或纯离线** |
| 离线中英文语音 | 云端流式 | **本机普通话 + 英语离线识别（Sherpa-ONNX）** |
| Coding Agent MCP | 无 | **支持（`open-skydive-mcp`，适配 Claude Code / Codex / Cursor）** |
| 只标注与安全接管 | 打断 / 接管 | **穿透覆盖层画圈教学 + 风险门控确认 + 动鼠标接管 + `Esc ×2` 退出** |

<a id="download"></a>

## 下载

**v0.4.0** 内置「夜航现场」、语音包安装引导和模型连接测试。按系统和芯片架构选择安装包，再从[发布页](https://github.com/Valen-Team/open-skydive/releases)下载对应的 `.sha256` 文件核验。

| 平台 | 下载 v0.4.0 | 安装和验证范围 |
| --- | --- | --- |
| macOS · Apple 芯片 | [DMG](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/Open-Skydive-0.4.0-mac-arm64.dmg) · [PKG](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/Open-Skydive-0.4.0-mac-arm64.pkg) | 将应用拖入「应用程序」或运行安装器，任选一种。应用只有临时签名，未经 Apple 公证。 |
| Windows · x64 | [EXE](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/Open-Skydive-0.4.0-windows-x64.exe) | 安装到当前用户目录。未签名，已核对安装包内容和 x64 组件，尚未在 Windows 实机运行。 |
| Linux · x64 | [Debian / Ubuntu](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/open-skydive_0.4.0_amd64.deb) · [便携版](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/open-skydive-linux-x64.tar.gz) | 未签名。控制桌面需要 X11。Wayland 下可以使用练习画布。 |

[SHA-256 校验和](https://github.com/Valen-Team/open-skydive/releases/download/v0.4.0/SHA256SUMS.txt) · [安装、权限与校验](docs/packaging.md) · [从源码运行](#build)

我们从 Mac PKG 和两种 Linux 包中解出了应用，验证了首次设置、练习画布和桌面标注。Linux 测试在隔离的 X11 桌面进行。Mac 和 Windows 的桌面控制仍属实验功能。若系统拦截下载或启动，请保留安全设置。

<a id="first-run"></a>

## 第一次使用

**已安装 Open Skydive？** 跟着[图文指南](docs/getting-started.zh-CN.md)配置离线语音、测试模型连接，再试一次真实窗口操作。

[▶ 一句话改好海报 · 13 秒原速实录](docs/moon-beat/one-sentence.mp4?raw=true) · [DeepSeek 在外部编辑器改日期 · 8.7 秒](docs/moon-beat/vision-date.mp4?raw=true) · [下载可编辑的 Excalidraw 海报](docs/moon-beat/one-sentence.excalidraw)

1. **零下载改一张演出海报。** 直接打开 **[在线交互画布](https://valen-team.github.io/open-skydive/demo/)**（或在应用 / 下载的[单文件练习画布](docs/open-skydive.html)里），点 **♫ 夜航现场 → 海报**。输入 `把底色换成奶油黄，日期改到8月24日，把贴纸贴到唱片上`，核对 **08.24** 后点 **导出**。还可以试试编曲和选座——无需账号、密钥或桌面权限。
2. **标注自己的窗口。** 在桌面版点 **控制电脑**，如需区域先框选主屏上的工作区，在设置抽屉中开启「只标注，不操作」后点 **应用**。试试 `圈出 500,500 中心`。这一步只画圈。
3. **试着操作。** 在浏览器打开[演示中的徒步手册](docs/field-guide-zh.html)，点 **控制电脑**，使用「本地指令」并关闭只标注。输入 `查找，然后输入“日落山脊”`，按提示分别核对查找快捷键和输入内容。演示中的 `圈出“17:40”` 还需开启「本地文字定位」并安装 Tesseract。

**随时接管**　执行中移动鼠标可暂停，等待确认时点击控制条外即可接管。一秒内按两次 **Esc** 退出桌面控制。已发出的操作不会被撤销。

<a id="workflows"></a>

## 更多桌面实录

<p align="center">
  <a href="docs/media/chromium-search-zh.mp4"><img src="assets/chromium-search-zh.gif" width="920" alt="在 Chromium 里查找“日落山脊”，再圈出集合时间 17:40"></a>
  <br><strong>在 Chromium 里查找“日落山脊”，再圈出集合时间 17:40</strong>
  <br><a href="docs/media/chromium-search-zh.mp4">▶ 看原速实录 · 10 秒</a> &nbsp;·&nbsp; 本地指令 · 两次确认 · 零模型调用
</p>

<table>
  <tr>
    <td width="50%" valign="top"><a href="https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/quotes-zh.mp4"><img src="docs/media/quotes-zh.gif" width="440" alt="在两个窗口之间比价填表"></a><br><a href="https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/quotes-zh.mp4"><strong>▶ 在两个窗口之间比价填表 · 25 秒</strong></a><br>8 套设备，预算 400 美元，两天内到货。核对四家报价，选出含运费 387 美元的 Cedar，填写采购草稿。</td>
    <td width="50%" valign="top"><a href="https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/workshop-zh.mp4"><img src="docs/media/workshop-zh.gif" width="440" alt="保存前改主意"></a><br><a href="https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/workshop-zh.mp4"><strong>▶ 保存前改主意 · 26 秒</strong></a><br>语音选好上午场。临时多出六位参加者，先打断保存，再改到能坐 30 人的晚场。</td>
  </tr>
</table>

以上三段均录自隔离的 Linux X11 桌面，使用示例数据和脚本确认。首段在独立的 Chromium 进程中打开本地网页，验证原生查找结果和圈选位置。比价使用 OCR 和 DeepSeek，改期使用合成语音。表中两段预览为两倍速，点击可看完整视频。

[浏览器录制脚本](tools/demo-native.mjs) · [原始比价录像](https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/quotes-full.mp4) · [原始改期录像](https://github.com/Valen-Team/open-skydive/releases/download/v0.3.0/workshop-full.mp4) · [核验方法](docs/testing.md)

<p align="center">
  <a href="docs/moon-beat/moon-beat.mp4?raw=true"><img src="docs/moon-beat/preview.gif" width="672" alt="语音打开电音模式，在 Excalidraw 里改海报，再换成三个连座"></a>
  <br><strong>MOON BEAT · 加鼓点、改海报，再给临时加入的朋友换个座</strong>
  <br><a href="docs/moon-beat/moon-beat.mp4?raw=true">▶ 开声音看合辑 · 35 秒</a> &nbsp;·&nbsp; 合成中文语音 · 实机剪辑
</p>

<p align="center">
  <strong>原速实录</strong> &nbsp; <a href="docs/moon-beat/music.mp4?raw=true">语音编曲</a> · <a href="docs/moon-beat/editor.mp4?raw=true">海报改稿</a> · <a href="docs/moon-beat/seats.mp4?raw=true">模拟选座</a>
  <br><a href="docs/moon-beat/README.md#zh">试用素材与录制说明</a>
</p>

<a id="local"></a>

## 哪些操作更快了

| 场景 | 改动 | 实测 |
| --- | --- | --- |
| 本地语音 | 每 20 毫秒送入一帧，快速模式用 400 毫秒判断停顿 | [5 条普通话回放](docs/benchmarks/speech04.json)和适中模式转写一致，其中 3 条提前 160 毫秒判停 |
| 视觉传输 | 桌面快速模式未启用 OCR 时缩小 JPEG 体积 | 三张测试图合计减少 34% 的字节，未测模型推理耗时 |
| 快速单击 | 缩短 X11 普通单击的等待，保留位置核验 | 从确认到窗口收到点击，中位数 **59.1 → 25.9 毫秒**，两组均命中 12/12 |
| 同一画面再次识别 | 每次重新截屏，图像完全一致时短时复用 OCR 结果 | 同一测试图片，首次识别 278.7 毫秒，复用 0.09 毫秒，不含截图 |
| 常用指令 | 如 `请向下滚动`、`在本页查找`、`切换到下一个标签页` | 桌面本地快捷路径无需模型请求，按键仍需确认 |

点击、文字识别和语音在 Linux X11 隔离环境中测试。点击计时不含语音、模型和人工决策。[原始数据与复测步骤](docs/performance.md)

<details>
<summary><b>本地快捷指令、语音和鼠标速度</b></summary>

「本地快捷指令」在控制桌面时默认开启。使用本地模式或选择 Realtime 以外的模型时，`向下滚动`、`新建标签页`、`圈出 500,500` 这类完全匹配的单步指令会在本机执行，无需请求模型。视觉模式下，`查找，然后输入“日落山脊”` 也可在本机处理，快捷键和输入内容分别确认。启用本地文字定位后，带引号的 `圈出“Save note”` 也可在本机处理。确认规则和只标注模式照常生效。

把指针移到选区里可滚动的页面上，按回车提交 `向下滚动`。完成后 **15 秒内**，下一句可以说 `再滚一点`，页面会沿原方向再滚一小段。在「设置」中关闭「本地快捷指令」，即可停用这项匹配和追问功能。模型模式下，未匹配的请求可能交给服务商处理。想全程离线，请选择「本地指令」。

**语音可选。** 在桌面应用中回到「练习画布」，选择「设置 → 下载语音包」。安装器会下载并校验约 134 MB 的[中英语音模型](https://github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models)，需要 `curl` 和支持 bzip2 的 `tar`。点麦克风开始说话。本次源码构建中，点击「停止当前动作」或按 Esc 会取消任务并关闭麦克风。单独结束收音可点击波形按钮。

**试试说到一半改口。** 在桌面模式开启「本地文字定位」，让屏幕上只出现一个“保存”按钮，试着说“点击保存”。如果中间转写能唯一匹配按钮，屏幕会先出现蓝圈。改口后蓝圈会消失。预览不会触发点击，执行前仍需核对正式审批。Gemini Live 也可使用已安装的语音包提前在本机转写。中文文字定位需要 Tesseract 中文语言包，配置方法见下文。[工作原理与测试方法](docs/performance.md#duplex-controls)

关闭本地麦克风时会丢弃本轮音频流。识别模型在内存中最多保留 45 秒，方便快速再次开启。

「设置 → 鼠标速度」也影响本地语音判停。「快速」模式用 **400 毫秒**的停顿判断一句话是否结束，「适中」和「慢速」使用 **550 毫秒**。如果说话停顿时容易被断句，请切回「适中」。实际响应时间还取决于识别、模型推理和操作耗时。[测速方法与限制](docs/performance.md)

</details>

<details>
<summary><b>在测试文档中体验框选、圈选和确认点击</b></summary>

1. **在真实窗口画个圈。** 打开一份测试文档，选择「控制电脑 → 框选工作区」，框住主屏上的一块区域。保留「本地指令」，勾选「只标注，不操作」，开启主屏控制。试试 `圈出 500,500`，横纵坐标分别从 0 到 1000，相对于选区计算。
2. **按文字找按钮。** 确保屏幕上能看到 Save note，启用「本地文字定位」，试试 `圈出“Save note”`。此功能需要安装 Tesseract 和英文语言包，并确保能从 PATH 找到 Tesseract。要识别中文，请另装简体中文语言包，启动前设置 `SKYDIVE_OCR_LANG=eng+chi_sim`。
3. **确认后再执行。** 关闭「只标注，不操作」，在测试文档里试试 `点击“Save note”`。先核对高亮目标，再点「确认执行」。本地指令也支持组合操作，例如 `点击“Enter title”；输入“旅行计划”`。

**留意键盘焦点。** 选区限制截图、OCR 和指针目标。键盘输入由焦点窗口接收，可能在选区外。未框选时，桌面捕获范围是整个主屏。在 macOS 上，请按需授予辅助功能、录屏和麦克风权限，分别用于操作电脑、捕获屏幕和收音。

桌面打字、快捷键、拖动、双击、右击和 OCR 点击都需要确认。建议保持「允许普通单击免确认」关闭。按文字点击时，指针到位后还会检查一次。若控件消失、出现重名或移动超出容差，应用会取消点击。复核仍可能漏掉变化。

模型在相近位置反复点击或重复输入时，应用会中止操作。操作后，应用会重新观察画面再接受完成报告。时钟、动画也会引起画面变化，重要结果请自行核对。

暂停后可输入新指令或点「继续执行」。如果点击途中被打断，请重新下令。

</details>

<a id="mcp"></a>

## 接入 Claude Code、Codex 与 Cursor（MCP）

Open Skydive 内置零依赖的 stdio [MCP 服务](docs/mcp.md)（`desktop/mcp.mjs`，位于最新 `main` 源码），让 Coding Agent 直接看屏、调用免 Key 的 Valen-Decision 定位图标与按钮、回答结构化屏幕问题、在桌面上实时画圈，并经审批门控执行操作：

```sh
# Claude Code 一行接入
claude mcp add open-skydive -- node /path/to/open-skydive/desktop/mcp.mjs
```

| MCP 工具 | 功能说明 |
| --- | --- |
| `skydive_observe` | 截取主屏（或读取本地图片），可选附带本机 Tesseract OCR 文字坐标 |
| `skydive_locate` | 调用免 Key 的 Valen-Decision `bbox` 定位任意图标/控件，可选直接在屏幕画圈 |
| `skydive_decide` | 单次前向对当前屏幕提问 1–8 个 `predicate / choice / score / bbox` 结构化问题 |
| `skydive_annotate` | 在桌面覆盖层绘制 `mark`、`arrow`、`draw`、`clear` 标注，不触发点击 |
| `skydive_act` | 校验或执行桌面动作 / 本地指令（默认安全 `dry-run`；`live: true` 经桌面桥接走完整确认与接管门控） |
| `skydive_stop` | 立即停止当前桌面任务并清除覆盖层标注 |

Codex、Cursor 配置与本机回环桥接（`SKYDIVE_MCP_PORT` / `SKYDIVE_MCP_TOKEN`）见 [docs/mcp.md](docs/mcp.md)。

<a id="privacy"></a>

## 连接模型与管理隐私

1. 在桌面版点 **连接模型**。选 **Gemini Live** 或 **DeepSeek 视觉** 时只需填写对应密钥。也可使用 OpenAI 或兼容服务，后者需配置模型 ID 和基础地址。
2. 点 **测试连接**。应用会发送一条固定短文本，或与 Gemini Live 建立测试连接。测试不发画面和语音，也不保存密钥，可能消耗额度。连通后还需单独验证看图效果。
3. 连接默认只在本次启动期间生效。若要下次继续使用，可在系统支持时勾选「使用系统加密存储」，再点「应用连接」。Mac 下次启动后可选择「解锁已保存的连接」。保存或解锁时，系统可能会请求访问应用的钥匙串项目。只在本次运行使用连接可不勾选。若此前已保存过连接，改为仅本次使用并应用后，会移除旧的已保存连接。
4. 在「输入方式」中选择模型，启用前核对服务地址和发送范围。文字请求失败时，应用不会自动切换到截图模型。

| 模式 | 发送给服务商的数据 |
| --- | --- |
| 本地指令 | 无模型请求。语音识别和可选的 OCR 都在本机运行。 |
| Valen-Decision（`valen-2b`，默认免费免密，位于 `main`） | 向 `https://api.valen-team.workers.dev`（或自定义 `VALEN_API_URL`）发送截图与当前指令，单次前向完成 `bbox` 定位、动作选择与风险评估。默认免费接口无需 API 密钥，高危点击始终需要确认。 |
| Gemini Live（实验） | 向 Google 发送任务信息与画面。开启麦克风后在本机检测讲话，发送语音及前后短暂环境声。桌面单击必须确认，可开启本地文字定位复核。 |
| DeepSeek 视觉（`deepseek-flash`） | 向 DeepSeek 官方接口发送画面、指令和近期动作，语音在本机转写。 |
| DeepSeek Flash（`deepseek-v4.1-flash`） | 指令、近期记录和本地 OCR 提取的文字与坐标，或练习画布的控件和文字。桌面操作需要 Tesseract。 |
| 其他模型 ID（Responses） | 指令、近期记录和每次决策时的截图。 |
| OpenAI Realtime | 发送指令，开启麦克风后持续传输音频，包括静音时段。只有检测到讲话或任务正在进行时才采样画面，等待确认时停止采样。此模式直连 OpenAI，尚未实测在线端点。 |

使用 DeepSeek Flash 文本规划时，包括 `deepseek-v4.1-flash-1017` 等带四位数字后缀的模型，可在设置中启用「用决策模型核对任务结果」。动作改变界面后，核验模型会收到任务目标和当前 OCR 文字或画布状态，并可在规划模型准备下一步时先确认任务完成。核验超时或证据不足时，交回规划模型处理。此选项默认关闭。启用时默认使用 Valen，也可通过 [启动环境](.env.example) 中的 `SKYDIVE_GOAL_DECIDER=jev` 和 `TYPESAFE_API_KEY` 选择 Jev。运行 `npm run test:dual-brain` 可复现[画布演示](docs/testing.md)。

OCR 文字也可能包含敏感信息。请使用可信服务和测试数据，费用及数据留存取决于服务商。X11 输入文字会临时使用剪贴板，并尽量恢复原有纯文本。

展开任务摘要可查看耗时、动作数量和服务商上报的 token 用量。[任务报告](src/activity.mjs)仅保存在内存中，与近期对话分开。「重置记忆」清除近期对话。「清除连接」移除应用内保存的连接并恢复启动配置，环境变量中的密钥可能仍然生效。

<a id="build"></a>

## 从源码运行和构建

需要图形桌面、Node.js 22.12 以上版本和 npm。请保留 npm 的可选平台依赖。

```sh
git clone https://github.com/Valen-Team/open-skydive.git
cd open-skydive
npm ci
npx install-electron
npm start
```

用 `npm run demo` 体验浏览器画布，`npm run build:demo` 构建独立 HTML，`npm run voice:install` 安装本地语音包。如需从启动环境配置模型，请参考 [`.env.example`](.env.example)。不要把密钥提交到版本库或放入分发包。

用 `npm test` 跑单元测试，在图形桌面用 `npm run test:desktop` 测试桌面应用。浏览器测试先运行 `npx playwright-core install chromium`，再运行 `npm run test:ui`。`npm run test:x11` 和 `npm run benchmark:x11` 会发送真实输入，请只在**隔离的 Xvfb 显示器**上运行。[测试说明](docs/testing.md) · [语音和桌面测速](docs/performance.md)

[安装包构建脚本](tools/build-installers.mjs)需要指定目标平台和与 [package.json](package.json) 版本相同的 Electron 官方 ZIP。把 ZIP 放到项目根目录，选择下表中对应的命令。脚本会核对锁定的校验值，将安装包和 SHA-256 文件写入 `out/`。

<details>
<summary><b>三平台构建命令</b></summary>

| 构建环境 | 命令 |
| --- | --- |
| macOS，需 `codesign`、`pkgbuild` 和 `hdiutil` | `npm run package:installer -- darwin-arm64 electron-v45.7.0-darwin-arm64.zip` |
| Linux，需 `unzip` 和 NSIS（`makensis`） | `npm run package:installer -- win32-x64 electron-v45.7.0-win32-x64.zip` |
| Linux x64，需 `unzip` 和 `dpkg-deb` | `npm run package:installer -- linux-x64 electron-v45.7.0-linux-x64.zip` |
| Linux x64 便携包 | `npm run package:linux` |

跨平台构建时，请备好目标平台对应的 Koffi 和 Sherpa ONNX 包，版本与锁文件保持一致。将 `SKYDIVE_NATIVE_MODULES` 指向包含这些包的目录。在 ZIP 文件名后加 `--check` 可仅校验构建输入。[打包详情](docs/packaging.md)

[会话控制器](src/session.mjs)拒绝过期确认，把模型任务限制在 12 轮规划和 36 个动作内。[动作协议](src/actions.mjs)在执行前校验模型输出。Linux X11 已在隔离显示器上实测。macOS 和 Windows 的桌面控制仍属实验功能，有待真机验证。

</details>

[旧版演示](https://github.com/Valen-Team/open-skydive/releases/tag/v0.2.0) · [早期测速](docs/benchmark.md)

## Valen Team 的更多项目

Open Skydive 是 [Valen Team · 万澜](https://github.com/Valen-Team)的开源项目之一。组织关注快速决策模型、递归自我改进（RSI）与 Agent 智能体。

- [Valen-Decision](https://github.com/Valen-Team/Valen/blob/main/README_zh.md)（[arXiv:2612.19976](https://arxiv.org/abs/2612.19976) · [HF Paper](https://huggingface.co/papers/2612.19976) · [文档](https://valen-team.github.io/zh-Hans/docs/)）：0.8B 至 27B 多模态 System One 决策模型，一次前向输出结构化概率与目标框。
- [Roller](https://github.com/Valen-Team/Roller/blob/main/README_zh-CN.md)（[arXiv:2611.40591](https://arxiv.org/abs/2611.40591) · [HF Paper](https://huggingface.co/papers/2611.40591) · [文档](https://valen-team.github.io/zh-Hans/roller/)）：面向多模型、多 Harness 的可复现 Agent 轨迹采集、Benchmark 评分与 SFT 导出框架。

本项目参考 [OpenAI Skydive 的公开行为](https://openai.com/index/meet-skydive/)，使用 [REA](https://github.com/morluto/rea) 检查公开文件后独立实现，与 OpenAI 无隶属关系。[分析证据与实现边界](docs/observations.md)

## 许可证

Open Skydive 采用 [Apache License 2.0](LICENSE)。安装包中的第三方组件保留各自的许可证。

## 社区交流

### 加入微信群

欢迎扫码加入 **Open Skydive 交流群**！分享你用语音完成的桌面操作、交流使用技巧，或告诉我们你希望下一个版本支持什么。

<p align="center">
  <a href="docs/media/wechat-group.png"><img src="docs/media/wechat-group-compact.svg" width="172" height="172" alt="用微信扫码加入 Open Skydive 交流群"></a>
  <br><sub>请在 2026 年 12 月 22 日前扫码。若已过期，欢迎在 <a href="https://github.com/Valen-Team/open-skydive/issues">Issues</a> 留言提醒我们更新。</sub>
</p>

### 贡献者

感谢每一位为 Open Skydive 编写代码、完善文档和测试桌面操作的朋友！[查看全部贡献者](https://github.com/Valen-Team/open-skydive/graphs/contributors)

<table>
  <tr>
    <td align="center"><a href="https://github.com/Liuziyu77"><img src="https://github.com/Liuziyu77.png?size=128" width="64" height="64" alt="Liuziyu77"><br><sub><b>Liuziyu77</b></sub></a></td>
    <td align="center"><a href="https://github.com/SYuan03"><img src="https://github.com/SYuan03.png?size=128" width="64" height="64" alt="SYuan03"><br><sub><b>SYuan03</b></sub></a></td>
    <td align="center"><a href="https://github.com/yuhangzang"><img src="https://github.com/yuhangzang.png?size=128" width="64" height="64" alt="yuhangzang"><br><sub><b>yuhangzang</b></sub></a></td>
  </tr>
</table>
