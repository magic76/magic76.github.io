# LINE sign-in from installed Koolo

The installed main-site PWA uses a same-origin POST to open LINE. No LINE Console callback changes are necessary. Ordinary web, Android APK, account linking, and Fortune keep their existing routes.

- If the callback has the originating PWA's proof cookie, finish in that browser.
- If it does not, the return browser shows a 10-character code without receiving a session. Switch to the installed Koolo app, open **Enter LINE verification code**, and enter the displayed code. Do not share the code or an authorization URL.
- An attempt is valid for at most ten minutes before authorization; a confirmed grant is valid for two minutes with five attempts. SQL consumes a grant once. Expired rows are no longer usable and are deleted on the next PWA sign-in start. We do not store LINE tokens or authorization codes.
- Validation uses the existing LINE callback URL, PKCE and nonce checks ([LINE Login documentation](https://developers.line.biz/en/docs/line-login/integrate-line-login/)). A PWA session also requires the originating proof cookie. Neither the state nor the handoff code alone establishes a session.

## Release checklist

Only after separate production approval: back up the existing auth D1 and apply migration 0106 before publishing the code; do not enable this via a second Worker or alternate callback. Validate Android installed PWA with LINE app authorization and split-browser completion, then smoke-test ordinary LINE on web and APK, plus Google on PWA. Test with an owner-controlled LINE account. Roll back the application revision if needed; the additive table can remain dormant and must not be dropped or edited without approval.
