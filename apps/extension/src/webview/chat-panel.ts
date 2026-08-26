export class ChatPanelWebview {
  getHtmlForWebview(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; img-src data:;">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Web AI Code Agent</title>
  <style>
    :root {
      --bg: #1e1e2e;
      --card-bg: #252538;
      --accent: #89b4fa;
      --text: #cdd6f4;
      --subtext: #a6adc8;
      --green: #a6e3a1;
      --yellow: #f9e2af;
      --red: #f38ba8;
      --border: #313244;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 12px;
      background: var(--bg);
      color: var(--text);
      display: flex;
      flex-direction: column;
      height: 100vh;
      box-sizing: border-box;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--border);
    }
    .status-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 8px;
      border-radius: 12px;
      background: rgba(166, 227, 161, 0.15);
      color: var(--green);
      font-size: 11px;
      font-weight: 600;
    }
    #messages {
      flex: 1;
      overflow-y: auto;
      margin: 12px 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .message-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 13px;
      line-height: 1.45;
    }
    .diff-preview {
      background: #11111b;
      border-radius: 4px;
      padding: 8px;
      font-family: monospace;
      font-size: 12px;
      overflow-x: auto;
      margin-top: 6px;
    }
    .diff-added { color: var(--green); }
    .diff-removed { color: var(--red); }
    .action-toolbar {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }
    button {
      background: var(--accent);
      color: #11111b;
      border: none;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    button.btn-danger {
      background: var(--red);
    }
    .input-box {
      display: flex;
      gap: 8px;
      margin-top: auto;
    }
    textarea {
      flex: 1;
      background: var(--card-bg);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 8px 10px;
      font-family: inherit;
      font-size: 13px;
      resize: none;
      height: 48px;
    }
  </style>
</head>
<body>
  <header>
    <strong>⚡ Web AI Code Agent</strong>
    <span class="status-badge">● Local Ready</span>
  </header>
  <div id="messages">
    <div class="message-card">
      Ready to assist! Ask me to explain code, fix diagnostics, refactor modules, or create APIs.
    </div>
  </div>
  <div class="input-box">
    <textarea id="promptInput" placeholder="Ask your local AI coding agent..."></textarea>
    <button id="sendBtn">Send</button>
  </div>
</body>
</html>`;
  }
}
