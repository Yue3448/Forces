## Summary

<!-- Briefly describe what this pull request changes and why. -->

## Type of change

- [ ] Bug fix
- [ ] New feature
- [ ] UI / styling / accessibility polish
- [ ] Documentation / packaging / CI
- [ ] Refactor / tests

## Checklist

- [ ] Changes stay focused and follow existing repository boundaries (`AGENTS.md`, `docs/DECISIONS.md`).
- [ ] No passwords, API keys, private handles, or real Codeforces statement dumps are committed.
- [ ] New or updated tests use synthetic fixtures only.
- [ ] Both English and Russian strings are updated if UI text changed.
- [ ] Local test results are clearly distinguished from official Codeforces verdicts (if applicable).
- [ ] Documentation / `CHANGELOG.md` updated if user-facing behavior changed.

## Verification

<!-- List the commands you actually ran and their results (mark skipped checks clearly). -->

- [ ] `npm run lint`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] `npx prettier --check ...`
- [ ] `cargo fmt --check --manifest-path src-tauri/Cargo.toml`
- [ ] `cargo clippy --locked --all-targets --manifest-path src-tauri/Cargo.toml -- -D warnings`
- [ ] `cargo test --locked --manifest-path src-tauri/Cargo.toml`
- [ ] `python3 -B -m unittest discover -s src-tauri`

## Screenshots / Notes (optional)

<!-- Attach before/after screenshots for visual changes or note any known limitations. -->
