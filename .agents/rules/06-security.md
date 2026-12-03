# Security
Activation: Always On

- Read all secrets exclusively from `.env`; keep `.env.example` updated; never hardcode, commit, or log secrets.
- Sandbox all agent file and tool operations to a designated workspace root; block path traversal (`..`, symlinks escaping root).
- Enforce an explicit shell command allowlist with execution timeouts; disallow network access from tools unless explicitly permitted.
- Require explicit human confirmation (`approval.request`) before executing sensitive or destructive tools.
- Validate and rate-limit every HTTP endpoint and WebSocket message; scope all persisted data per user.
- Never trust LLM output as raw code or shell commands to execute outside the sandbox.
