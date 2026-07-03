---
name: session cookie testing limitation
description: Why curl-based manual testing of authenticated endpoints fails in this app, and what to use instead.
---

The app's express-session cookie is configured with `secure: true`. Curl (or any client) hitting the plain `http://localhost:5000` dev URL directly will never receive or send that cookie, so manual `curl -c/-b cookies.txt` login-flow testing always looks like an auth failure even when the app works correctly.

**Why:** the dev server is normally reached through Replit's HTTPS-terminating proxy in the browser; raw local http curl bypasses that.

**How to apply:** for any authenticated-flow verification (login, session-gated APIs), use the `runTest` browser-based testing tool instead of curl. If you must use DB-state shortcuts (e.g. granting `is_admin`) mid-test, force a full page navigation/reload afterward so the app re-fetches `/api/auth/user` with the updated row — client-side navigation alone may not.
