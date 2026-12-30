# Public sync investigation · 2026-12-30

## What failed

The old Rust adapter erased the cause of client setup, send and body-read failures by returning Offline. The UI appended a cached-data claim even on a fresh database. No surviving diagnostic identified the transport stage of the originally reported failure. The old message alone cannot establish that the account, DNS, VPN or server caused it.

**The 8 s connect deadline was too short for the observed HTTPS path.** On the real desktop Sync all path, before connection reuse, the history request resolved in 24 ms and entered the nonblocking TLS handshake about 12 ms after TCP connect started. The first application write followed 16.123 s later. The socket was established during the wait. The profile and catalog took roughly 0.1 s each to reach the same point. This explains how one public read can time out even when a terminal probe succeeds. Timing alone cannot locate the delay beyond the client or attribute it to a particular VPN, network or server. With the longer deadline all three stages completed. Temporary instrumentation measured resolver, connect and OpenSSL call times without recording payloads.

The final adapter also shares one client with a 10 s idle connection pool. A subsequent real Rust run observed one DNS lookup, one TCP connection and three HTTPS writes, retrieving all three datasets in 5.48 s.

**Separate slow DNS reproduction.** The first host lookup took about 10 s and returned addresses. Subsequent timed lookups typically took 15–35 ms. In a controlled comparison, a temporary Linux test wrapper delayed getaddrinfo for the API host by 10 s and passed through real results. The original Rust smoke test failed with Offline after 10.04 s. With a 20 s connect budget before pooling, the same test completed in 39.92 s, with three lookups of 10.015–10.024 s. All successful responses came from Codeforces. No DNS overrides, TLS exceptions or alternate origins were used. The resolver can take time to finish even after a timeout.

## Cross-checks

- curl used the application user agent and the same user.info query with handles and checkHistoricHandles=false. HTTP 200, JSON OK, DNS 35 ms, TLS verification result 0, total 262 ms. The unmodified native public test also succeeded under normal conditions in 5.85 s. It validated and stored the requested profile, 50 submissions from user.status (handle, from=1, count=50) and 11,652 problems from problemset.problems with no filters in fresh in-memory SQLite. No rate limit, invalid handle or schema error observed.
- Arch Linux returned IPv4 and IPv6 records. The sampled IPv4 route used tun0 and the sampled IPv6 route was unreachable. IPv4 worked through the tunnel. No standard HTTP, HTTPS, ALL or NO proxy variables were present in either the shell or the running desktop process. No evidence required forcing an address family or changing the VPN. Other VPNs and authenticated proxies remain untested.
- Tauri grants the local window a synchronize command. Rust performs HTTPS off the UI thread through reqwest with native TLS and system trust. The renderer needs no remote connect permission. No credentials, web sessions or submission requests are involved.
- Reviewed the [API introduction](https://codeforces.com/apiHelp), [methods](https://codeforces.com/apiHelp/methods), [objects](https://codeforces.com/apiHelp/objects), [crawler rules](https://codeforces.com/robots.txt) and [terms](https://codeforces.com/terms). The reader could not access the [general](https://codeforces.com/blog/entry/4088) or [AI](https://codeforces.com/blog/entry/133941) round articles. No round targeted.

## Recovery and privacy

The [scheduler](../ARCHITECTURE.md) serializes attempts. HTTP 429, call-limit envelopes and 503 with positive Retry-After pause reads for at least 30 s, honoring a longer server delay. Access restrictions, unexpected content, certificate errors and API rejections stop the operation. HTTP 400 can carry a structured API error. Unknown messages stay generic. Resolver and proxy classification is best effort because some library errors have no public typed cause.

Settings → Integrations reports the latest operation in memory. An absent HTTP status means no response status was recorded. Proxy environment reports only presence of HTTPS_PROXY or ALL_PROXY (including lowercase). Check the launch environment and NO_PROXY exclusions if desktop and terminal differ. The flag cannot establish whether a proxy was used. Never share credentials or raw environment dumps.

Successful profile, history and catalog writes commit independently. A later failure keeps earlier commits and the last successful data for the failed resource. A history timestamp distinguishes an observed empty history from an unfetched one. Startup now loads local data first and checks recent submissions once for the active profile unless disabled. A failed check is visible in the footer and Settings. There is no periodic connectivity probe. The subsequent [full public history update](../ARCHITECTURE.md) replaces the 50-row request used in these original measurements.
