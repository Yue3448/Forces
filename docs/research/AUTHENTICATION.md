# Identity and session boundaries

2026-12-30 · Provisional design. [API authorization](https://codeforces.com/apiHelp), [method restrictions](https://codeforces.com/apiHelp/methods), [privacy policy](https://codeforces.com/privacy), [crawler directives](https://codeforces.com/robots.txt).

## Which identity is needed?

|Approach|Benefit|Cost and decision|
|---|---|---|
|Track a public handle|No credentials, supports public history and profile switching|Anyone can type a name. Say “Tracking”, never “Signed in”. Preferred.|
|Signed API reads|Owner or role-specific data within API permissions|Key management, clock skew and sensitive query strings. No login exchange documented. Defer until a private read is justified.|
|System browser|User recognizes the real origin and uses an existing session. Forces receives no credentials.|External UI and manual return. Safest immediate handoff. No callback assumed.|
|Isolated webview|Potential in-app manual sign-in and submission on the official site|Shows Codeforces UI, may fail a challenge, may share storage, has weaker origin cues. Requires permission and validation.|
|Rust copies cookies or drives login|Could in principle issue session-bearing requests|Duplicates bearer secrets and loses browser context. Undocumented CSRF, challenge, expiry and policy dependencies. Reject.|

Codeforces describes cookie use for identity and preferences. We could not verify current login fields, CAPTCHA provider or frequency, session names, flags, lifetime, remember-me semantics, second factors or server logout behavior. A Cloudflare challenge on a public problem is evidence of access friction, not evidence that every login requires CAPTCHA. Historical [clients](EXISTING_CLIENTS.md) show forms and cookies. No supported OAuth, device authorization or password-free API-to-site exchange found in reviewed documentation.

## Conditional embedded flow

1. After permission, create a separate top-level external [WebviewWindow](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html) from Rust. Start incognito. Require a tested isolated data store or a separate helper process with its own ephemeral context. A different window label alone does not establish isolation. Never navigate the editor webview to the site.
2. Keep the actual HTTPS origin visible in trusted chrome. Restrict navigations to reviewed exact hosts and paths, recheck redirects, reject credentials in URLs, non-HTTPS, app schemes, downloads, popups and unreviewed identity providers. Block permissions and native bridges. If the official flow requires unsupported behavior, close and offer the normal browser.
3. User types only into Codeforces. No input interception, injected script, automation, cookie export, challenge solving service, saved password or DOM inspection. The website owns CSRF, session renewal and final action. Never claim login succeeded from a redirect. Let the user verify their displayed handle, especially before submission.
4. Treat return to login, access denial or challenge as requiring user attention. Do not replay actions. Use official logout interactively if available. On disconnect destroy the isolated context including caches and service workers, cancel pending reads, forget private data and remove relevant keyring entries. Clearing local state cannot prove server invalidation or revoke API keys. For suspected compromise direct the user to Codeforces account controls for session termination and key revocation.
5. Permit one website identity at a time until isolation including crash recovery is demonstrated. Namespace tracked profiles by local UUID and confirmed canonical handle. Never infer the website identity from that selection. On switch discard stale asynchronous results via a generation number.

## Can Rust reuse the session?

[Tauri's Rust window API](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindow.html) lists cookie operations including cookies_for_url. [reqwest](https://docs.rs/reqwest/latest/reqwest/struct.ClientBuilder.html) can use its own cookie provider. These are separate stores. A native bridge could keep values out of React, but API presence does not establish Linux cookie completeness, matching browser origin rules, correct rotation, challenge compatibility or permission to replay. No secure, supported end-to-end reuse verified. Keep the public HTTP client cookie-free.

Use [Secret Service](https://specifications.freedesktop.org/secret-service/latest/) via a native backend for any later approved API key pair. Provision through a trusted native prompt or external keyring, never React or a command line. Use opaque lookup labels, keep both halves secret, and display only connection status. If locked, unavailable or insecurely configured, leave private access disabled. Never silently fall back to disk. See [security](SECURITY.md) for command restrictions.
