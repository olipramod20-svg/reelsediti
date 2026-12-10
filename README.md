# Reelsediti

Reelsediti is a local-first vertical video editor prototype. It analyzes uploaded reference video cuts in the browser, can ask a configured AI service to describe sampled frames, searches stock libraries through server-side API keys, and exports a silent video from imported media.

## Open it in Chrome

1. Install Node.js 18 or newer.
2. Download and extract the repository, or open its folder if already cloned.
3. Double-click `Open-Reelsediti.cmd` to start the local server and open the editor.
4. Keep the minimized server window open while editing.

To stop the local server, close its minimized window. You can also run `npm start` in a terminal and open `http://127.0.0.1:4173`. If Chrome says the site cannot be reached, start the server first; do not open `index.html` directly.

The Node server listens only on this computer. A static host can display the editor, but server-side GPT and stock API features need a Node host and securely configured API keys.

## Optional service keys

The editor and local scene-cut timing work without service keys. To enable GPT descriptions and suggestions, and live stock result cards, set keys in the terminal before starting the server. Never put keys in `index.html`, commit them, or paste them into chat.

PowerShell example (replace the values on your own computer):

```powershell
$env:OPENAI_API_KEY = "your OpenAI API key"
$env:PEXELS_API_KEY = "your Pexels API key"
$env:PIXABAY_API_KEY = "your Pixabay API key"
npm start
```

`OPENAI_MODEL` can optionally select another model available to the configured API project. The default is `gpt-4.1-mini`.

The scene analyzer samples still frames in the browser. When `OPENAI_API_KEY` is configured and you add a reference video, those sampled frames are sent to OpenAI for visual descriptions; the full reference video and its audio are not sent by that endpoint. The GPT edit panel sends only your prompt and the scene text. Stock provider keys stay on the local server. API use may be subject to each provider's account limits and charges.

Without stock keys, each scene still has links to search Pexels and Pixabay manually. You download the media from the provider and import it into Reelsediti yourself.

## Editing and export

The first edit places imported video and photo files into the reference scenes in file order. You can select or drag media to another scene, edit captions and timings, and adjust caption style, effects, emojis, and stickers. The canvas export contains no audio track so you can add music on Facebook. Chrome exports MP4 when its recorder supports it; otherwise it offers WebM and identifies that format before download.

Projects and imported media are saved in this browser's local IndexedDB storage. They are not synced to GitHub.
