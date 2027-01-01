# Working on Forces

- Read [status](PROGRESS.md), [feasibility](docs/research/FEASIBILITY.md) and [roadmap](docs/ROADMAP.md) first. Phase 0 ends at research. Do not start implementation without explicit direction. Treat [architecture](docs/ARCHITECTURE.md) as provisional.
- Preserve the unofficial, personal, non-commercial Linux desktop goal. Keep Codeforces as the sole official judge. Disclose development with OpenAI Codex under human direction in README and future application credits.
- Never hardcode a development handle. Separate public tracking, signed reads and website sessions. Collect no passwords. Keep secrets out of frontend state, databases, logs, fixtures and Git.
- Recheck current official docs, crawler rules, terms and round rules before changing integrations. Use the shared rate limit. Stop at challenges and access restrictions. Do not automate website flows or redistribute content without established permission.
- Never submit a real solution without explicit authorization. Never automatically resend an uncertain attempt. Preserve unresolved states and distinguish local checks from official verdicts.
- Keep remote pages unprivileged and running code isolated. Do not weaken OS protections or silently fall back to unsandboxed execution. Use synthetic fixtures for tests.
- Favor small verifiable changes. Record sources, dates, uncertainties, actual checks and unresolved blockers. Update progress when decisions change. Keep future releases standalone without a development server. Do not publish packages or send external inquiries without approval.

## Shared context for Codex and Antigravity

1. After the initial reading, check [decisions](docs/DECISIONS.md), the relevant [task record](docs/tasks/) and `git status --short`. Compare the handoff with the current diff and preserve existing work. A proposed next step does not authorize implementation.
2. Reuse the task record across sessions. For new work, use the next unused three-digit number and a short name in `docs/tasks/NNN-name.md`. Link it from the roadmap. Mark active work with the agent name, date and scope so the other agent can see who is editing what.
3. Before handing off, update the record with status, date, agent, goal, affected files, checks and results, skipped checks, blockers and the next concrete step. Keep it useful without chat history. Exclude credentials, private inputs and raw logs.
4. Append durable decisions with their rationale and evidence to [DECISIONS.md](docs/DECISIONS.md). Link superseding decisions instead of silently rewriting history. Update the roadmap when priorities change, architecture when boundaries change and [progress](PROGRESS.md) for milestones and decisions.
