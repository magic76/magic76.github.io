# Auth D1 retention

The existing crew-guest-trial Worker cron runs every five minutes. At 01:00 Taipei it also runs one D1 batch; failures do not suppress video TTS or affect the request path.

- Login and text sessions: delete only after expiry (seconds and milliseconds respectively).
- Voice reconnect windows: delete one hour after the deadline.
- Single-use ticket nonces: retain seven days, well beyond the 90-second signed ticket lifetime.
- Per-visitor daily voice/text counters: retain 90 Taipei calendar days; current quotas are untouched.
- Keep aggregate daily counts, account records, feedback, paid orders, wallet events and reports. Video TTS has its own existing retention.

Deploy the existing Worker through its normal Wrangler path after CI; check the active version and cron invocation before treating maintenance as live. No new database, binding, cron expression or Worker is needed.
