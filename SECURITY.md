# Security checklist

This app has no server. Everything runs in the browser on the phone. The main risks are leaked keys, malicious content, and a compromised page. Each item below is applied in the code or is a rule for whoever edits it.

## Applied in the code

- [x] **No key in the repo.** Keys are read from the user's xlsx in the browser and stored only in localStorage. `.gitignore` blocks xlsx, csv, env and key files. `scripts/scan-secrets.sh` scans for key patterns (run it before every push; it can be a pre-commit hook).
- [x] **Optional encryption at rest.** A passphrase encrypts the stored keys with AES-GCM (PBKDF2-SHA256, 250,000 iterations, random salt and IV). The passphrase is never stored. The page re-locks after 10 minutes in the background.
- [x] **Keys only go to their own provider.** All network calls go through one wrapper (`Net.fetch`): https only, fixed host allowlist, no cookies, no referrer, no redirects. Keys are sent in headers, never in URLs. Error text is scrubbed of anything key-shaped before it is shown.
- [x] **Strict Content Security Policy** (meta tag): no inline scripts or styles, no eval, no frames or objects, `connect-src` limited to the providers above, `base-uri` and `form-action` locked. This limits what an injected script could do and where it could send keys.
- [x] **No `innerHTML` with data.** All UI is built with DOM APIs and `textContent`. Model output is untrusted: it is length-clamped, stripped of control characters and angle brackets, and only ever shown as text.
- [x] **Prompt-injection hygiene.** The user topic is wrapped as data in the script prompt. Model output cannot trigger actions, it is only text for scenes.
- [x] **Safe file input.** The xlsx is capped at 2 MB, 500 rows, 5 sheets, no formulas or macros are read. Uploaded images must be png, jpeg or webp and under 12 MB. Provider images are checked for type and size.
- [x] **Patched parser.** SheetJS 0.20.3, vendored (not loaded from a CDN). Versions before 0.19.3 have a prototype pollution bug (CVE-2023-30533) and before 0.20.2 a ReDoS (CVE-2024-22363).
- [x] **Spend guard.** Paid OpenAI images are off by default and need a confirmation tap. Nothing paid runs silently.
- [x] **Service worker caches only this site's own files**, never API calls or keys.
- [x] **Wipe button** removes keys and all local data.

## Rules for anyone editing this repo (including AI assistants)

1. Never paste a real key into code, tests, commits, issues, screenshots or chat. Use fake values.
2. Never load scripts, fonts or styles from another site. Vendor them and keep the CSP strict.
3. Never add `innerHTML`, `eval`, `new Function`, `document.write` or inline event handlers.
4. Any new network host must be added both to the allowlist in `api.js` and to `connect-src` in `index.html`, and justified.
5. Do not log request headers, keys or full provider responses.
6. Pin and vendor dependencies. Check for known advisories before updating.
7. Run `scripts/scan-secrets.sh` before every push.
8. Keep the repo free of personal data and of the user's key file.

## Residual risks (cannot be fixed in a static app)

- Anyone with access to the unlocked phone or to the browser profile can read stored keys. Use the passphrase lock and a screen lock.
- A key in the browser is exposed if the site is ever compromised (for example, a takeover of the GitHub account or repo). Protect the GitHub account with 2FA, use a short-lived token, and rotate keys if in doubt.
- GitHub Pages cannot set HTTP security headers, so `frame-ancestors` and similar headers are not available. The meta CSP covers script and connection control.
- Free image services (Pollinations, AI Horde) receive the scene description text.
- If a key ever leaks, revoke it at the provider immediately. Keys that were pasted into chats or printed in logs should be rotated.

## Sources used for this checklist

- OWASP WSTG, Browser Storage: https://wstg.owasp.org/latest/15-Client-side/11-Browser_Storage/
- OWASP Content Security Policy Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- MDN, Content Security Policy: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
- Invicti, security issues in 20,000 vibe-coded apps: https://www.invicti.com/blog/security-labs/security-issues-in-vibe-coded-web-apps-analyzed
- Kaspersky, risks of vibe coding and LLM assistants: https://www.kaspersky.co.uk/blog/vibe-coding-2025-risks/29613/
- Cloud Security Alliance, Secure Vibe Coding Guide: https://cloudsecurityalliance.org/blog/2025/04/09/secure-vibe-coding-guide
- SheetJS advisories: https://cdn.sheetjs.com/advisories/CVE-2023-30533 and https://github.com/advisories/GHSA-5pgg-2g8v-p4x9
