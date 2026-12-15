const requested =
  new URLSearchParams(location.search).get('lang') || localStorage.getItem('language') || navigator.language
export const en = !requested.toLowerCase().startsWith('zh')

const translations = {
  '请提供 1 到 120 个字符的查找内容': 'Enter 1 to 120 characters to find.',
  '文字为空、过长或含有控制字符': 'Text is empty, too long or contains control characters.',
  '尚未执行操作，无法确认结果，请检查屏幕': 'No action was taken. Check the screen to confirm the result.',
  '操作已中断，请重新下令': 'Action interrupted. Give a new instruction.',
  '未观察到界面变化，无法确认操作结果，请检查屏幕':
    'No visible change detected. Check the screen to confirm the result.',
  '请退出桌面控制，在“设置”中下载语音包后重试。':
    'Exit desktop control and download the speech pack in Settings before retrying.',
  请允许使用麦克风并重试: 'Allow microphone access and try again.',
  解锁已保存的连接: 'Unlock saved connection',
  请指定向上或向下滚动: 'Please specify scroll up or down.',
  滚动距离不能为负数: 'Use a positive scroll distance.',
  请提供简短的控件文字: 'Enter a short control label.',
  模型连接: 'Model connection',
  '用决策模型核对任务结果': 'Check task completion with a decision model',
  'Valen 已核对界面，目标已完成': 'Valen verified the goal on screen.',
  'Jev 已核对界面，目标已完成': 'Jev verified the goal on screen.',
  '指令包含撤回或条件，请明确要执行的操作': 'Please confirm the intended action without conditions.',
  连接模型: 'Connect model',
  '没有听清指令，请重试': 'Could not hear the command clearly. Please try again.',
  运行示例: 'Run demo',
  试试桌面标注: 'Annotate desktop',
  启用桌面标注: 'Enable annotations',
  '只在屏幕上标注，不点击或输入。1 秒内双按 Esc 退出。':
    'Only draw on your screen. No clicking or typing. Press Esc twice in one second to exit.',
  '试试“圈出 500,500 中心”': 'Try “mark 500,500 Center”',
  '一键换配色、改标题、圈出收藏。仅在这张海报上离线运行，无需 API 密钥。':
    'Change the colors, edit the title and circle Favorite. This poster demo runs offline without an API key.',
  '只标注已开启。试试“圈出收藏按钮”。': 'Guide only is on. Try “Circle Favorite”.',
  '把标题改成 Golden Hour': 'Change title to Golden Hour',
  '把标题改成 Pine Trails': 'Change title to Pine Trails',
  把配色换成森林: 'Use forest',
  服务商: 'Provider',
  'DeepSeek 视觉': 'DeepSeek Vision',
  'Ollama（本地免密）': 'Ollama (Local · No key)',
  'LM Studio（本地免密）': 'LM Studio (Local · No key)',
  '兼容视觉模型': 'Compatible Vision',
  '可选（本机无需密钥）': 'Optional (no key needed locally)',
  '仅向本机模型服务发送固定短文本，无需密钥。': 'Sends a short text probe to your local server with no API key.',
  '环境与权限自检': 'System & permission check',
  '重新检查': 'Re-check',
  '正在检查环境…': 'Checking environment…',
  '打开系统设置': 'Open Settings',
  '未配置 Anthropic API 密钥': 'Enter an Anthropic API key in Controls.',
  'Anthropic 截图无效': 'Invalid screenshot for Anthropic.',
  'Anthropic 45 秒内没有响应': 'Anthropic did not respond within 45 seconds.',
  'Anthropic 连接失败或响应无效': 'Anthropic is unreachable or sent an invalid response.',
  'Anthropic 没有完成响应，已停止': 'Anthropic returned an incomplete response. Stopped.',
  '未配置兼容视觉模型地址': 'Configure a compatible vision model endpoint in Controls.',
  '远程视觉模型需要 API 密钥': 'A remote vision model requires an API key.',
  '视觉模型截图无效': 'Invalid screenshot for vision model.',
  '语音控制仍在测试中，桌面单击需要确认。': 'Voice control is experimental. Desktop clicks require approval.',
  '可能产生 API 费用。连接失败时不会切换到其他服务。':
    'API charges may apply. A failed connection never switches to another provider.',
  兼容服务: 'Compatible service',
  服务地址: 'Base URL',
  主模型: 'Model ID',
  备选模型: 'Alternate ID',
  可选: 'Optional',
  'API 密钥': 'API key',
  输入新密钥: 'Enter a new key',
  使用系统加密存储: 'Remember with system encryption',
  清除连接: 'Clear connection',
  应用连接: 'Use connection',
  测试连接: 'Test connection',
  设置语音: 'Set up speech',
  重新下载: 'Retry download',
  '正在测试连接…': 'Testing connection…',
  '主模型已回复。点“应用连接”继续。': 'The primary model replied. Select Use connection to continue.',
  '实时连接测试成功。点“应用连接”继续。': 'Live connection verified. Select Use connection to continue.',
  '请核对密钥和模型访问权限。': 'Check your API key and model access.',
  '请检查余额、配额和请求频率，稍后重试。': 'Check your balance, quota and rate limits. Try again later.',
  '服务暂不可用，请稍后重试。': 'Service unavailable. Try again later.',
  '请求未通过，请核对主模型和接口地址。': 'Request rejected. Check the model ID and endpoint.',
  '服务未返回有效回复，请核对接口兼容性和模型。': 'No valid reply. Check the API format and model.',
  '连接超时，请检查网络后重试。': 'Connection timed out. Check your network and try again.',
  '无法连接，请检查网络和服务地址。': 'Could not connect. Check your network and endpoint.',
  '请等待上一次测试完成。': 'Wait for the previous test to finish.',
  '仅测试实时连接，不发送画面或声音。可能产生费用。':
    'Tests the live connection without sending images or audio. Charges may apply.',
  '测试会给主模型发送固定短文本，不含画面或声音。可能产生费用。':
    'Sends a fixed text prompt to the primary model without images or audio. Charges may apply.',
  '请先核对服务地址，测试会将密钥发给该服务。':
    'Verify the base URL first. The test sends your key to that service.',
  '关闭设置，点击麦克风开始说话。再次点击波形可停止收音。':
    'Close Settings and click the microphone to speak. Click the waveform to stop listening.',
  '正在下载并校验语音包…': 'Downloading and verifying the speech pack…',
  本地快捷指令: 'Local shortcuts',
  离线语音: 'Offline speech',
  麦克风: 'Microphone',
  系统默认: 'System default',
  已保存的麦克风: 'Saved microphone',
  下载语音包: 'Download speech pack',
  请先退出桌面控制: 'Exit desktop control first.',
  请检查语音包路径: 'Check the speech pack path.',
  '下载失败，请检查网络、curl 和 tar 后重试': 'Check your connection, curl and tar, then retry.',
  'Windows 未接受输入，请检查窗口和权限': 'Windows refused input. Check window permissions.',
  '检测到手动按键，已取消输入': 'Keyboard input detected. Automatic input canceled.',
  'Mac 未接受输入，请检查窗口和权限': 'macOS refused input. Check window permissions.',
  请先松开鼠标按键: 'Release the mouse buttons first.',

  退出: 'Exit',
  '检测到连续重复的动作，请接管或换个说法': 'Repeated action detected. Take over or rephrase your request.',
  缩放: 'Zoom',
  最小化: 'Minimize',
  本地模式: 'Local',
  控制电脑: 'Control desktop',
  练习画布: 'Practice canvas',
  清除标注: 'Clear marks',
  海报标题: 'Poster title',
  '在这里试用语音或文字指令，操作仅作用于这张海报。': 'Try voice or text. Only this poster changes.',
  '在这里试用文字指令，操作仅作用于这张海报。': 'Try a text command. Only this poster changes.',
  配色: 'Palette',
  海蓝: 'Sky',
  松林: 'Forest',
  日落: 'Sunset',
  还原: 'Reset',
  收藏: 'Favorite',
  已收藏: 'Saved',
  关闭设置: 'Close settings',
  控制设置: 'Controls',
  操作范围: 'Target',
  输入方式: 'Mode',
  主屏幕: 'Primary display',
  工作区: 'Workspace',
  整个主屏: 'Entire display',
  框选工作区: 'Select area',
  清除: 'Clear',
  请重新框选屏幕区域: 'Select a screen area again.',
  请将鼠标移回工作区: 'Move your pointer back to the workspace.',
  '屏幕比例已改变，请重新选取区域': 'Screen proportions changed. Select the area again.',
  本地指令: 'Local commands',
  本地文字定位: 'Find labels with local OCR',
  请在设置中启用本地文字定位: 'Enable “Find labels with local OCR” in Controls.',
  未找到匹配的文字: 'No exact text match. Check spelling or move the panel.',
  找到多个相同的控件: 'More than one match. Narrow the selected area.',
  视觉模型: 'Vision',
  如何配置模型: 'How to configure models',
  '目标已移动，已取消点击，请重新下令': 'Target moved. Click cancelled. Please try again.',
  '点击已中断，请重新下令': 'Click interrupted. Please issue a new command.',
  '所选模型未配置，请检查设置': 'This model is unavailable. Check your settings.',
  鼠标速度: 'Pointer speed',
  慢速: 'Slow',
  适中: 'Normal',
  快速: 'Fast',
  '只标注，不操作': 'Guide only',
  允许普通单击免确认: 'Skip review for ordinary clicks',
  普通单击倒计时自动确认: 'Auto-approve ordinary clicks after a countdown',
  '倒计时时长（毫秒）': 'Countdown duration (ms)',
  '高风险单击也自动倒计时（不推荐）': 'Also auto-countdown risky clicks (not recommended)',
  '密钥来自 T3 配置，无需填写': 'Key comes from your T3 config, nothing to enter',
  '未找到 T3 Code 配置，请确认 ~/.config/opencode/opencode.json':
    'T3 Code config not found. Check ~/.config/opencode/opencode.json.',
  '模型服务来自 T3 Code 配置，密钥留在该配置内，不进入本应用。':
    'The model service comes from your T3 Code config. Its key stays in that config and never enters this app.',
  '纯文本模型（用本地 OCR 规划）': 'Text-only model (plan with local OCR)',
  'T3 Code 配置里没有可用的模型服务': 'No usable model service in the T3 Code config.',
  自定义模型指令: 'Custom model instructions',
  '例如：每次只执行一步，用中文回答': 'Example: work one step at a time.',
  重置记忆: 'Forget history',
  应用: 'Apply',
  开启主屏控制: 'Enable desktop',
  同意并启用: 'Agree and enable',
  收起: 'Dismiss',
  取消: 'Cancel',
  确认执行: 'Approve',
  立即执行: 'Run now',
  继续执行: 'Resume',
  发送指令: 'Enter a command',
  '说出或输入你想做的事…': 'Talk or type a request…',
  开始说话: 'Start listening',
  断开语音: 'Stop listening',
  执行指令: 'Run command',
  停止当前动作: 'Stop action',
  '正在聆听…': 'Listening…',
  退出控制: 'Leave desktop',
  换成日落: 'Use sunset',
  换成松林: 'Use forest',
  更改标题: 'Change title',
  圈出收藏按钮: 'Circle Favorite',
  在画布上移动鼠标可接管: 'Move the mouse over the canvas to take over',
  设置: 'Settings',
  '把标题改成 Cloud Nine': 'Change title to Cloud Nine',
  把配色换成日落: 'Use sunset',
  把配色换成松林: 'Use forest',
  已完成: 'Done',
  已重置记忆: 'History cleared',
  已停止: 'Stopped',
  已由你接管: 'You took over',
  '再按一次 Esc 退出': 'Press Esc again to exit',
  已取消操作: 'Cancelled',
  检测到新语音: 'Listening for a new request',
  正在听你的新指令: 'Listening for a new request',
  '请检查执行目标和内容。': 'Check the target and content before continuing.',
  '输入新的指令以调整…': 'Type to steer…',
  待确认: 'Review',
  试试这个配色: 'Choose this palette',
  在这里修改标题: 'Edit the title here',
  在这里切换配色: 'Change palette here',
  点这里收藏: 'Favorite here',
  恢复初始画面: 'Reset poster',
  已断开: 'Disconnected',
  '正在连接实时模型…': 'Connecting to Realtime…',
  实时模型已连接: 'Realtime connected',
  实时连接还未就绪: 'The live connection is not ready yet.',
  实时连接未就绪: 'The live connection is not ready yet.',
  实时画面不可用: 'Live screen capture is unavailable.',
  '未配置 DeepSeek 视觉模型密钥': 'Enter a DeepSeek Vision API key in Controls.',
  '未配置 Valen-Decision 接口地址': 'Valen-Decision endpoint is not configured.',
  'Valen-Decision 截图无效': 'Invalid screenshot for Valen-Decision.',
  'Valen-Decision 30 秒内没有响应': 'Valen-Decision did not respond within 30 seconds.',
  'Valen-Decision 连接失败或响应无效': 'Valen-Decision is unreachable or sent an invalid response.',
  'Valen-Decision 返回了无效响应': 'Valen-Decision returned an invalid response.',
  '未在当前画面找到匹配目标，请换个说法或手动操作':
    'No matching target found on screen. Rephrase or take over manually.',
  '请提供要执行的指令': 'Enter an instruction to run.',
  'DeepSeek 截图无效': 'Invalid screenshot for DeepSeek.',
  'DeepSeek 45 秒内没有响应': 'DeepSeek did not respond within 45 seconds.',
  'DeepSeek 连接失败或响应无效': 'DeepSeek is unreachable or sent an invalid response.',
  'DeepSeek 没有完成响应，已停止': 'DeepSeek returned an incomplete response. Stopped.',
  'Gemini Live 需要 GEMINI_API_KEY': 'Enter a Gemini Live API key in Controls.',
  'Gemini Live 模型名称无效': 'Invalid Gemini Live model ID.',
  'Gemini 屏幕帧无效': 'Invalid screen frame for Gemini.',
  'Gemini Live 连接超时': 'Gemini Live connection timed out.',
  'Gemini Live 连接失败，请检查网络、密钥和模型权限':
    'Could not connect to Gemini Live. Check your network, API key and model access.',
  'Gemini Live 连接已断开': 'Gemini Live disconnected.',
  'Gemini Live 连接已关闭': 'Gemini Live connection closed.',
  'Gemini Live 未接受请求，请检查模型和额度': 'Gemini Live rejected the request. Check the model and quota.',
  'Gemini Live 返回了无效事件': 'Gemini Live returned an invalid event.',
  'Gemini Live 返回了意外的工具调用': 'Gemini Live returned an unexpected tool call.',
  'Gemini Live 连接拥塞，已停止收音': 'Gemini Live connection is congested. Microphone stopped.',
  'Gemini Live 还未就绪': 'Gemini Live is not ready yet.',
  'Gemini Live 响应超时': 'Gemini Live response timed out.',
  仅标注模式下不能操作界面: 'Desktop actions are disabled in Guide only mode.',
  '本地模式支持换配色、改标题、收藏和标注。试试下方示例。':
    'Try changing the palette, editing the title or circling Favorite.',
  '试试「圈出 500,500 中心」「点击 250,400」或「向下滚动」。自然语言需要视觉模型。':
    'Try “mark 500,500 Center”, “click 250,400” or “scroll down”. For natural language, switch to Vision.',
  '运行 npm run voice:install 安装中英语音包': 'Install local speech with npm run voice:install',
  '无法确认目标窗口，已取消输入': 'Could not confirm the target window. Input cancelled.',
  '实时连接拥塞，已停止收音': 'Realtime connection is congested. Microphone stopped.',
  '实时语音重置超时，请重新连接': 'Resetting live audio timed out. Please reconnect.',
  '指令不完整，请补充': 'The request is incomplete. Please say the full command.',
  '语音指令已变更，请重新下令': 'The transcript changed. Please repeat the command.',
  请先切换到需要操作的窗口: 'Focus the target window first.',
  '操作位置被控制条遮挡，请拖动控制条后重试': 'The control bar overlaps the target. Drag it away and retry.',
  '仅标注模式下不能操作界面，请改用“圈出”或“指出”': 'Guide only is enabled. Try “Circle Favorite”.',
  不支持这个按键组合: 'Unsupported shortcut.',
  请先点击海报标题: 'Select the poster title first.',
  此操作仅适用于主屏幕: 'This action is available only on the desktop.',
  动作坐标或数值超出范围: 'Coordinates or values out of range.',
  '模型没有返回有效的 JSON 动作，已停止': 'Invalid model response. Stopped.',
  '模型连接失败，请检查网络和基础地址': 'Could not connect to the model. Check the endpoint.',
  '请在“隐私与安全性 → 辅助功能”中授权当前应用，然后重试':
    'Grant Accessibility access in Privacy & Security and retry.',
  '桌面控制需要 X11 会话': 'Desktop control requires an X11 session on Linux.',
  此系统暂不支持控制桌面: 'Desktop control is unavailable on this system.',
}
export function t(text) {
  if (!en || !text) return text
  if (Object.hasOwn(translations, text)) return translations[text]
  const deepseek = /^DeepSeek 请求失败 \(HTTP (\d+)\)/.exec(text)
  if (deepseek)
    return 'DeepSeek request failed (HTTP ' + deepseek[1] + '). Check the API key, access and quota.'
  const valen = /^Valen-Decision 请求失败 \(HTTP (\d+)\)/.exec(text)
  if (valen) return 'Valen-Decision request failed (HTTP ' + valen[1] + '). Try again later or check the endpoint.'
  const anthropic = /^Anthropic 请求失败 \(HTTP (\d+)\)/.exec(text)
  if (anthropic)
    return 'Anthropic request failed (HTTP ' + anthropic[1] + '). Check the API key, access and quota.'
  const verbs = {
    点击: 'Click',
    双击: 'Double-click',
    右击: 'Right-click',
    移动: 'Move',
    标注: 'Mark',
    绘制: 'Draw',
    拖动: 'Drag',
    按下: 'Press',
    输入: 'Type',
    画箭头: 'Arrow',
    等待: 'Wait',
    滚动: 'Scroll',
    向上滚动: 'Scroll up',
    向下滚动: 'Scroll down',
  }
  return text.replace(
    /^(点击|双击|右击|移动|标注|绘制|拖动|按下|输入|画箭头|等待|滚动|向上滚动|向下滚动)(?= |$)/,
    (v) => verbs[v],
  )
}

export function localize() {
  document.documentElement.lang = en ? 'en' : 'zh-CN'
  if (en) {
    const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (it.nextNode()) {
      const node = it.currentNode,
        key = node.nodeValue.trim()
      if (key) node.nodeValue = node.nodeValue.replace(key, t(key))
    }
    for (const attr of ['title', 'placeholder', 'aria-label', 'data-prompt']) {
      for (const el of document.querySelectorAll('[' + attr + ']'))
        el.setAttribute(attr, t(el.getAttribute(attr)))
    }
  }
  const language = document.getElementById('language')
  language.textContent = en ? '中文' : 'EN'
  language.onclick = () => {
    localStorage.setItem('language', en ? 'zh' : 'en')
    if (window.sky) {
      window.sky.call('reloadLanguage')
      return
    }
    const url = new URL(location.href)
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', en ? 'zh' : 'en')
      location.replace(url)
    } else location.reload()
  }
}
