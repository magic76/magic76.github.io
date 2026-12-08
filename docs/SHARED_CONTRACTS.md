# Crew Teacher — Shared payload and domain-event contracts (P1)

This **extends**, not replaces, the existing local Web behavior contract at `contracts/crew-teacher/v1.json`.

## Source of truth

- **Web source**: `contracts/crew-teacher/interfaces/v1.json` in this repository. Historical Android metadata remains for compatibility.
- **Verifier**: `node scripts/verify-teacher-interfaces.cjs` offline, without credentials or remote equality requirements.
- **Release**: Web contract and implementation are maintained together. Coordinate actual shared-interface changes with affected consumers; no mandatory Android-first merge.
- **Deployment**: No runtime contract downloads or new servers. Data remains locally stored where already implemented; no cross-device sync is implied.

## Guaranteed by the current automated verifier

1. The Web roster contains **16 friend + 16 teacher IDs** matching the local contract and identity manifest. No current Android equality is asserted.
2. Real **published Web Shorts JSON** has the prescribed fields, valid references, unique post IDs, relative WebP paths and explicit timezones.
3. Sample role, friend-topic memory-scope and domain-event payloads are validated, including **negative** cases (wrong role, forbidden topic owner, assistant game move before required speech).
4. CI fails when those fixtures or Web roster / Shorts format drift from the local contract.

## Still requiring app-level integration / manual verification

- The domain event envelope is **a proposed normalized app-level event**, **not Gemini Live's native WebSocket protocol**. The fixture test does **not yet** intercept all runtime events.
- Local friend-topic memory is currently implemented separately in Java and TypeScript. Sample scope tests protect the contract design, **not all actual reads**. Do not claim this alone proves isolation. Continue the existing behavior verifier and regression tests.
- Full image consistency, Live reconnect speech ordering, real-device silence handling and role-by-role memories still require end-to-end checks.
- The verifier implements a limited, documented validation vocabulary instead of a full JSON Schema compiler. Do not add unsupported schema keywords without expanding the verifier or adopting a standard library.

## Agent workflow

1. Read `AGENTS.md`, behavior `v1.json` and `interfaces/v1.json` before editing covered features.
2. Update the local Web contract, implementation and regression tests together. Advance `revision` for semantic changes. Keep old versions stable; breaking payload changes require `v2` and an explicit migration.
3. Run both local contract verifiers and relevant Web tests. Coordinate with actual external consumers when their shared interfaces change.
4. Note what is protected by CI and what still needs device/browser verification.

## P1 compatibility expectations

- Stable lower-case IDs, with explicit `friend` and `teacher` namespaces.
- Shorts `schema: 1`, `kind: "crew-shorts"`. Unknown new Shorts fields are ignored; missing optional fields default safely. Changing the meaning of existing fields requires a new version.
- Personal learner facts and `friend-topic` notes are not interchangeable. Friend-topic notes belong to one friend + learning language. An explicit memory opt-out wins over defaults.
- `live` and `game` domain events are logical design contracts, not transport promises. When a game turn explicitly requires speech-first, the move must not be applied before the assistant speech is complete.
