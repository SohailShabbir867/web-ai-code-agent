# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |

## Security Architecture

Web AI Code Agent implements defense-in-depth with multiple security layers:

- **4 Permission Modes**: `READ_ONLY`, `SUGGEST`, `INTERACTIVE`, `TRUSTED` — each progressively allows more actions
- **Command Risk Classifier**: Terminal commands are classified as `low`, `medium`, `high`, or `critical` risk before execution
- **Secret Redaction**: API keys, tokens, and passwords are automatically redacted from context sent to AI providers
- **Workspace Sandboxing**: File operations are confined to the workspace root when `allowOutsideWorkspace` is disabled
- **Content Security Policy**: The VS Code webview panel enforces a strict CSP preventing XSS attacks
- **Verification Command Validation**: AI-generated verification commands are validated through SafetyEngine before execution

For a complete breakdown, see our [Threat Model](docs/security/threat-model.md).

## Reporting a Vulnerability

**Please do NOT open a public issue for security vulnerabilities.**

Instead:

1. **GitHub Security Advisory**: Open a [private security advisory](https://github.com/user/web-ai-code-agent/security/advisories/new) on this repository.
2. **Email**: Contact the maintainers directly with details of the vulnerability.

### What to Include

- Description of the vulnerability
- Steps to reproduce
- Potential impact assessment
- Suggested fix (if you have one)

### Response Timeline

| Action | Timeline |
|--------|----------|
| Acknowledgment | Within 48 hours |
| Initial triage | Within 1 week |
| Fix development | Within 2 weeks for critical issues |
| Public disclosure | After fix is released |

## Scope

The following are in scope for security reports:

- Command injection through AI model outputs
- Path traversal escaping the workspace sandbox
- Prompt injection attacks
- Secret/credential exfiltration
- XSS in the VS Code webview panel
- Privilege escalation through permission mode bypass
