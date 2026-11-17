# Start ReelGuard in Antigravity

## 1. Prepare the workspace

1. Create or open the ReelGuard project folder in Antigravity.
2. Copy `AGENTS.md`, `PRD.md`, `SRS_v1.0.md` and `ReelGuard_Clickable_Prototype_v1.html` into the project root. Keep the files together.
3. If you already have code in the repository, do not replace it. Add the documents and ask the agent to inspect the existing structure first.
4. Open `ReelGuard_Clickable_Prototype_v1.html` in a browser when reviewing the UX.

Antigravity automatically discovers workspace `AGENTS.md` rules. The project-level file tells the agent to read the PRD, SRS and prototype before implementation.

## 2. First prompt to the Antigravity agent

Paste this as the first task:

> Read `AGENTS.md`, `PRD.md`, `SRS_v1.0.md`, and inspect `ReelGuard_Clickable_Prototype_v1.html` before making changes. Then inspect the current workspace and report whether it is empty or an existing app. Do not implement the full product yet. Execute **Phase 0 only** from the PRD: verify Expo SDK compatibility, create/adapt the minimal Android project, prove the Android SAF file picker and native streaming copy, implement/test the native clock snapshot, and run the native playback-enforcement spike. The playback proof must demonstrate that the native watchdog pauses the player while the JavaScript thread is deliberately stalled. If `expo-video` cannot pass, document and prototype the Media3 guarded-view alternative. Add architecture decision documents and a status checklist. Run the available tests/builds and report exact results. Do not claim any unrun test passed.

## 3. After Phase 0 passes

Ask the agent to implement one phase at a time. Suggested sequence:

- “Implement Phase 1 from PRD and verify all checks.”
- “Implement Phase 2 from PRD and verify all checks.”
- “Implement Phase 3 from PRD. Prioritize the native allowance enforcement acceptance tests.”
- “Implement Phase 4 from PRD.”
- “Implement Phase 5 from PRD and produce a release-readiness report.”

Do not move past Phase 0 if native playback enforcement is unproven.

## 4. Development environment note

A physical Android phone is preferred for SAF, share intents, clock and playback validation. An emulator is useful for routine UI development but is not a substitute for physical-device playback enforcement tests. On a lower-memory development machine, avoid running multiple Android Gradle builds/emulators simultaneously.
