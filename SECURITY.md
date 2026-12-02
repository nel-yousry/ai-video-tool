# Security checklist

This app has no server. Everything runs in the browser on the phone. The main risks are leaked keys, malicious content, and a compromised page. Each item below is applied in the code or is a rule for whoever edits it.

## Applied in the code

- [x] **No key in the repo.** Keys are read from the user's xlsx in the browser and stored only in localStorage. `.gitignore` blocks xlsx, csv, env and key files. `scripts/scan-secrets.sh` scans for key patterns (run it before every push; it can be a pre-commit hook).
- [x] **Keys are never stored in plain text.** With a passphrase (8+ characters) they are saved encrypted. Without one they stay in memory only and vanish when the page closes. Failed unlock attempts are slowed down. A passphrase encrypts the stored keys with AES-GCM (PBKDF2-SHA256, 600,000 iterations as OWASP recommends, random salt and IV per save). The passphrase is never stored. The page re-locks after 10 minutes in the background.
- [x] **Keys only go to their own provider.** All network calls go through one wrapper (`Net.fetch`): https only, fixed host allowlist, no cookies, no referrer, no redirects. Keys are sent in headers, never in URLs. Error text is scrubbed of anything key-shaped before it is shown.
- [x] **Strict Content Security Policy** (meta tag): no inline scripts or styles, no eval, no frames or objects, `connect-src` limited to the providers above, `base-uri` and `form-action` locked. This limits what an injected script could do and where it could send keys.
- [x] **No `innerHTML` with data.** All UI is built with DOM APIs and `textContent`. Model output is untrusted: it is length-clamped, stripped of control characters and angle brackets, and only ever shown as text.
- [x] **Prompt-injection hygiene.** The user topic is wrapped as data in the script prompt. Model output cannot trigger actions, it is only text for scenes.
- [x] **Safe file input.** The xlsx is capped at 2 MB, 500 rows, 5 sheets, no formulas or macros are read. Uploaded images must be png, jpeg or webp and under 12 MB. Provider images are checked for type and size.
- [x] **Patched parser.** SheetJS 0.20.3, vendored (not loaded from a CDN). Versions before 0.19.3 have a prototype pollution bug (CVE-2023-30533) and before 0.20.2 a ReDoS (CVE-2024-22363).
- [x] **Spend guard.** Paid OpenAI images are off by default and need a confirmation tap. Nothing paid runs silently.
- [x] **Service worker caches only this site's own files**, never API calls or keys.
- [x] **Wipe button** removes keys and all local data.

- [x] **Trusted Types required** (`require-trusted-types-for 'script'`) so no string can reach an HTML or script sink.
- [x] **Anti-framing guard** (GitHub Pages cannot send `frame-ancestors`): the page blanks itself if it is loaded inside a frame.
- [x] **Service worker is locked down**: fixed file list only, `redirect: error`, only basic 200 responses cached, network first, never touches cross-origin or API calls.
- [x] **Vendored dependency integrity**: `vendor/SHA256SUMS` records the hash of the SheetJS build (0.20.3 from cdn.sheetjs.com).

## Findings from research and what was done

| Finding | Source | Action |
| --- | --- | --- |
| All GitHub Pages sites of one account share one origin, so localStorage is shared with every other project site on `<user>.github.io`. A bug in any sibling site can read it. | https://tomashubelbauer.github.io/github-pages-local-storage/ and https://github.com/astrapi69/bibliogon/issues/991 | Keys are only stored encrypted, or in memory only. Best fix: host this tool on its own origin (separate GitHub org or custom domain). Not done yet, needs the user's decision. |
| Google API keys in public pages can silently authenticate to Gemini and cause large bills. | https://www.reddit.com/r/cybersecurity/comments/1rjpijd/2863_google_api_keys_on_public_websites_now/ and https://cloud.google.com/blog/topics/developers-practitioners/api-keys-are-open-secrets | No key is in the site or repo. Users should restrict keys and set quotas/budgets in Google Cloud. |
| Real incidents: keys found in vibe-coded frontend source, losses of $40 to $300. | https://www.reddit.com/r/vibecoding/comments/1qy7vph/i_let_claude_write_my_frontend_js_and_just_found/ and https://www.reddit.com/r/GeminiAI/comments/1ngvbmk/lost_300_due_to_an_api_key_leak_from_vibe_coding/ | Secret scan script, .gitignore, rules below. |
| Model output is untrusted (OWASP LLM05 Improper Output Handling, LLM01 Prompt Injection). | https://genai.owasp.org/llmrisk2023-24/llm02-insecure-output-handling/ and https://learn.microsoft.com/en-us/security/zero-trust/catalog-ai-attack-techniques/insecure-output-handling | Clamp, strip, text-only rendering, Trusted Types, topic wrapped as data. |
| Service workers can persist stale or poisoned code and intercept all requests. | https://wstg.owasp.org/latest/15-Client-side/18-Service_Workers/ and https://progressivewebapps.com/security/service-worker-security/ | Allowlist, redirect error, basic responses only. If a bad version ever ships, bump the cache name `aivt-v2` or delete `sw.js` content to unregister. |
| CSP must cover script-src, object-src and base-uri to stop XSS. `'self'` can be bypassed by JSONP or uploads on the same origin. | https://developer.chrome.com/docs/lighthouse/best-practices/csp-xss and https://centralcsp.com/en/blog/jsonp-csp-bypass | All three set. The repo has no JSONP endpoints or user-uploaded files. |
| PBKDF2-SHA256 should use 600k iterations. GCM nonce must be unique per encryption. | https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html and https://wstg.owasp.org/latest/13-Weak_Cryptography/04-Weak_Cryptographic_Primitives/ | 600k iterations, new random salt and IV on every save. |
| Supply chain attacks on popular npm packages (axios, March 2026). | https://www.microsoft.com/en-us/security/blog/2026/04/01/mitigating-the-axios-npm-supply-chain-compromise/ | No npm runtime dependencies. One vendored file with a recorded hash. No CDN scripts. |
| Account takeover and subdomain takeover risks for Pages. | https://wstg.owasp.org/latest/06-Configuration_and_Deployment_Management/08-Subdomain_Takeover/ | No custom domain used. Turn on 2FA for the GitHub account. |
| SheetJS 0.18.5 vulnerable (CVE-2023-30533, CVE-2024-22363). | https://cdn.sheetjs.com/advisories/CVE-2023-30533 and https://github.com/advisories/GHSA-5pgg-2g8v-p4x9 | Upgraded to 0.20.3. |

## Scanning tools: what is free for a private repo

Checked against GitHub docs (https://docs.github.com/en/code-security/getting-started/github-security-features, https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/private-repository-enablement, https://github.com/ossf/scorecard-action/).

| Tool | Private repo, GitHub Free | Status |
| --- | --- | --- |
| Dependency graph, Dependabot alerts, Dependabot security updates | Free | Enabled (API returned 204). The repo has no package manifest, so there is nothing for it to alert on today. |
| GitHub secret scanning and push protection | Not available (needs paid Secret Protection; free on public repos) | Replaced by gitleaks + `scripts/scan-secrets.sh` |
| CodeQL code scanning | Public repos only (private needs paid Code Security) | Replaced by Semgrep |
| OSSF Scorecard action | Public repos (private needs GitHub Advanced Security) | Run it once the repo is public, optional |
| Semgrep (p/javascript, p/security-audit, p/xss) | Free CLI | Run: 0 findings on 90 rules |
| gitleaks 8.30.1, full history and tree | Free | Run: no leaks |
| retire.js (known-vulnerable JS libraries) | Free | Run: no known vulnerabilities, vendored SheetJS 0.20.3 included |
| Google CSP Evaluator | Free | Only note: 'self' in script-src is fine here because the repo has no JSONP and no uploads |
| Security headers scanners (securityheaders.com, Mozilla Observatory) | Need a live URL | Run after publishing. GitHub Pages cannot send headers, so expect a low header grade. The meta CSP and framing guard are the mitigation. |

The same checks are written as a GitHub Actions workflow in `ci/security.yml.disabled`. Copy it to `.github/workflows/security.yml` to enable it (pushing a workflow needs a token with the `workflow` scope, which the current token does not have).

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

## More sources

- GitHub's CSP journey: https://github.blog/engineering/platform-security/githubs-csp-journey/
- Lighthouse CSP XSS audit: https://developer.chrome.com/docs/lighthouse/best-practices/csp-xss

## Sources used for this checklist

- OWASP WSTG, Browser Storage: https://wstg.owasp.org/latest/15-Client-side/11-Browser_Storage/
- OWASP Content Security Policy Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- MDN, Content Security Policy: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
- Invicti, security issues in 20,000 vibe-coded apps: https://www.invicti.com/blog/security-labs/security-issues-in-vibe-coded-web-apps-analyzed
- Kaspersky, risks of vibe coding and LLM assistants: https://www.kaspersky.co.uk/blog/vibe-coding-2025-risks/29613/
- Cloud Security Alliance, Secure Vibe Coding Guide: https://cloudsecurityalliance.org/blog/2025/04/09/secure-vibe-coding-guide
- SheetJS advisories: https://cdn.sheetjs.com/advisories/CVE-2023-30533 and https://github.com/advisories/GHSA-5pgg-2g8v-p4x9
