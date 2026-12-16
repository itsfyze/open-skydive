# Your first session with Open Skydive

[简体中文](getting-started.zh-CN.md) · [Project home](../README.md)

Follow these steps in **Open Skydive 0.4.0**. [Choose your installer and verify the download](packaging.md).

Launch **Open Skydive**. Select **EN** at the top if needed. Start by typing on the practice canvas. You can do this without an account, an API key or desktop permissions. The standalone HTML runs page exercises only. Use the installed app for speech, model connections and control of other windows.

![Practice canvas with Moon Beat at the upper right and Set up speech at the bottom](media/start-en.jpg)

## 1. Put on a show

From **Practice canvas**, open **♫ Moon Beat**. Choose a scene and click an example or type a command and press Enter. These exercises use local rules and affect only the practice scene.

| Scene | Try this | Check the result |
| --- | --- | --- |
| Music | Enter `Add drums`, `Bring in the bass`, then `Turn on rave mode` | Each switch lights up. Click **Play** if you hear nothing. |
| Poster | `Make the poster butter yellow, move the date to August 24, and put the ALL NIGHT sticker on the record` | Look for **08.24**. Click **Export** to save an editable `.excalidraw` file for Excalidraw. |
| Seats | Enter `Two seats near the front`, then `Three seats in row C` | A4 and A5 change to C4, C5 and C6. No purchase takes place. |

[Watch the 13-second recording](moon-beat/one-sentence.mp4?raw=true) · [Download the editable poster](moon-beat/one-sentence.excalidraw)

![Butter yellow poster showing 08.24 and the ALL NIGHT sticker on the record](media/poster-en.jpg)

**Reset** affects the current scene. Click **×** to return. If Moon Beat is missing, open **Settings**, select **Practice canvas** and **Local commands**, turn off **Guide only**, then click **Apply**.

## 2. Add speech if you want it

From the canvas footer, select **Set up speech → Download speech pack**. The app downloads and verifies about 134 MB from GitHub for English and Mandarin. When **Offline speech · Ready** appears, close Settings, return to Music, click the microphone, allow access and say “Bring in the bass.” Click the microphone again to stop listening.

![Download speech pack in Control settings](media/voice-en.jpg)

Skip this step for typing. If the pack is installed, **Settings** shows its status. If the download fails, check access to GitHub, `curl` and `tar` with bzip2 support, then select **Retry download**. [Offline installation](packaging.md#optional-speech-pack)

## 3. Find something in another window

1. Download the [sample field guide](field-guide.html) and open it in a browser on your primary display. In the app, choose **Control desktop → Select area**, drag around the page, enable **Guide only** in the settings drawer and click **Apply**. Enter `mark 500,500 Center`. The circle should appear in the middle of the selection. Each axis runs from 0 to 1000.
2. Press **Esc twice within one second** to return. Choose **Control desktop**, select the page area again, choose **Local commands**, turn off **Guide only**, keep click review enabled and select **Enable desktop**.
3. Click the browser page, then enter `find then type "Sunset Ridge"` in the floating bar. Check the target window and click **Approve** separately for the shortcut and the text. Look for the highlighted name and the **17:40** start time.

A selection limits screenshots and pointer targets. Typing still goes to the focused window. Move the mouse to pause during execution, check the screen and click **Resume**. Click **Cancel** to reject a proposed action. **Stop action** and Esc cancel the task and close the microphone in the current source build. Input already delivered cannot be undone. The waveform also lets you mute at any time. Click **Exit** or double-press Esc to leave desktop control.

## 4. Let a model see the screen

On the canvas, choose **Connect model** or **Settings → Model connection**, select a provider and enter your **API key**. These two options fill in the model ID automatically.

| Provider | What it receives |
| --- | --- |
| **DeepSeek Vision** | A screenshot, instructions and recent actions each turn. Speech uses the local pack for transcription. |
| **Google · Gemini Live** | Images and task context during speech or tasks. With the mic on, detected speech includes brief surrounding audio. No speech pack needed. Desktop clicks require approval. |

Select **Test connection**. The app sends a fixed text prompt or opens a Gemini Live test session. It sends no images or audio and saves no key. Charges may apply. On success, select **Use connection**. Start with **Practice canvas**, review the disclosure and click **Allow canvas screenshots**. For Gemini, wait for **Realtime connected**. Enter `Circle Favorite` and check the result. For other windows, use **Control desktop → Select area**, review the selection and click **Allow screenshots & control**.

![Test connection and Use connection buttons in Model connection](media/connection-en.jpg)

The test checks that the service responds. Use the circle task to check its interpretation of the image. Repeated clicks or an unchanged image after an action can stop a task. An animation can also change an image, so check important results yourself.

**Missing small text?** Select a smaller area around it. In [this recording](moon-beat/vision-date.mp4?raw=true), DeepSeek changed 06.14 to 08.24 in Excalidraw after two full-screen trials aimed above the date. Use a copy and check each proposal.

Keys last until you quit unless you select **Remember with system encryption** on a supported device. On Mac, select **Unlock saved connection** on the next launch. Keychain may request access. **Applying a new connection replaces the saved one even if the new one is temporary.** Use **Clear connection** to remove the app’s saved record.

## Troubleshooting

- **Desktop control fails.** On Mac, grant Accessibility in Privacy & Security and Screen Recording for capture. On Windows, start with a non-elevated test window. Linux requires X11, libX11 and libXtst. Use the canvas on Wayland.
- **Connection fails.** Check network access, credentials, quota and model permissions. Verify any custom base URL before testing. The service at that address receives your key.
- **Label missing.** Local OCR needs Tesseract and one unique text match. For English and Simplified Chinese, install both language packs and set `SKYDIVE_OCR_LANG=eng+chi_sim` before launch. Browser Find works without OCR.
