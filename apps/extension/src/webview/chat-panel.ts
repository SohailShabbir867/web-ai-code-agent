export class ChatPanelWebview {
  getHtmlForWebview(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Web AI Code Agent</title>
  <style>
    body { font-family: sans-serif; padding: 12px; }
    .chat-header { font-weight: bold; margin-bottom: 8px; }
    .status-badge { color: green; }
  </style>
</head>
<body>
  <div class="chat-header">Web AI Code Agent <span class="status-badge">● Ready</span></div>
  <div id="messages"></div>
  <textarea id="promptInput" placeholder="Ask your local AI coding agent..."></textarea>
  <button id="sendBtn">Send</button>
</body>
</html>`;
  }
}
