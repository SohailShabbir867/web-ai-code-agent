# Threat Model & Security

## Threat Categories

| Threat | Description | Mitigation | Residual Risk |
| --- | --- | --- | --- |
| **Prompt Injection** | Malicious code in the workspace tricks the LLM into executing harmful actions. | AWAITING_APPROVAL state requires user confirmation before execution. | Low (User must approve). |
| **Path Traversal** | LLM attempts to read/write outside the workspace directory. | `action-engine` enforces strict path normalization and sandbox boundaries. | Low. |
| **Command Injection** | LLM constructs a shell command with chained malicious commands. | Commands are executed with shell escaping; Risk Classifier flags high-risk commands. | Medium (Zero-day bypasses possible). |
| **Secret Exfiltration** | LLM reads a `.env` file and sends it to the chat UI. | `context-engine` Secret Scanner redacts known secret patterns before IPC transmission. | Low. |
| **XSS in Webview** | Malicious model output contains script tags rendered in VS Code. | Extension UI uses strict CSP and sanitizes all markdown/HTML. | Low. |

## Permission Modes

Configured in `packages/config`.

1. **READ_ONLY**: The agent can only read files and run read-only commands (e.g., `ls`, `cat`). No edits allowed.
2. **SUGGEST**: The agent generates diffs, but all file changes are presented as VS Code suggestions. No direct terminal execution.
3. **INTERACTIVE**: The agent queues actions. The task transitions to `AWAITING_APPROVAL`. The user clicks "Approve" or "Reject".
4. **TRUSTED**: The agent autonomously executes file edits and non-critical terminal commands without prompting.

## Command Risk Classification

The `action-engine` classifies shell commands before execution:

| Level | Description | Examples |
| --- | --- | --- |
| **CRITICAL** | System modification, dangerous operations | `rm -rf /`, `curl | bash`, `chmod 777` |
| **HIGH** | Network access, package installation | `npm install`, `wget`, `git push` |
| **MEDIUM** | Project compilation, safe scripts | `npm run build`, `tsc`, `make` |
| **LOW** | Read-only operations, info gathering | `ls`, `cat`, `git status`, `echo` |

## Secret Redaction Patterns

The `packages/context-engine` uses regular expressions and entropy checks to find:
- AWS Access Keys (`AKIA...`)
- RSA Private Keys (`-----BEGIN PRIVATE KEY-----`)
- GitHub Tokens (`ghp_...`)
- Generic secrets (`password = "..."`)

*All secrets are replaced with `<REDACTED_SECRET>` before transmission to the provider.*

## Workspace Sandboxing

The file tools in `action-engine` verify that all absolute paths resolve as descendants of the current VS Code workspace root. Any attempt to read `/etc/passwd` or `C:\Windows` will immediately fail the task.
