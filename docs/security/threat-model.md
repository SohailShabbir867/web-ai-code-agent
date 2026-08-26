# Threat Model & Security

## Security Principles

- **Local Execution**: Core brain runs locally on user's machine.
- **Explicit Permission**: File modifications and terminal executions require user verification/audit logging.
- **Isolated Sessions**: Browser automation instances isolate authentication tokens and cookies.
- **Audit Trails**: All agent actions are recorded to local SQLite storage for replay and auditability.
