# How Lattice signs students in

This describes the React client and FastAPI v1 implementation in the working tree. For test outcomes and the boundary between local checks and live configuration, see [Test results](TEST_RESULTS.md). All API paths below start with `/api/v1`.

## Choosing a session

| Entry | What the browser keeps | What requires the API |
| --- | --- | --- |
| Continue as guest | A guest marker with ID zero and device-scoped progress | No account creation or session renewal. Using the registration flow to transfer progress requires a connection. |
| Email or Google | A numeric account hint, scoped progress and an HttpOnly refresh cookie. The access token lives in memory. | Sign-in, session renewal, account operations and synchronized progress |
| Shared device | The hint and progress use session storage for this tab. Account sign-in uses a browser-session cookie without Max-Age. | The same server checks and expiry apply to accounts. Sign out before leaving, even if closing the tab. |

In [AuthContext](src/context/AuthContext.tsx#L64), ID zero selects the local learner. Other IDs are hints about which account may resume. A successful refresh and a matching `GET /auth/me` establish identity. A storage value cannot grant server access. [Session hint handling](src/session.ts#L6) tolerates blocked storage and [removes legacy browser tokens](src/session.ts#L44) at startup. This can require one new sign-in after the upgrade. The app does not send old browser tokens to migrate a session.

A shared-device cookie can still be sent by other tabs in the same browser profile. Browsers may also restore a previous session. If storage is unavailable, an in-memory guest can work during the visit but should export important work privately before leaving. Downloads remain on the device after logout.

## Email sign-in and renewal

1. The [session client](src/api.ts#L104) sends JSON to `POST /auth/register` or `POST /auth/login` with credentials enabled and `X-Lattice-Session` set to `browser` or `shared`. [FastAPI](backend/app/api/v1/endpoints/auth.py#L27) checks the header and requires an exact Origin in the union of approved frontend and CORS origins. Keep both lists limited to trusted Lattice sites. This check also applies to browser-mode refresh and logout. [CORS](backend/app/main.py#L120) controls which cross-origin clients can send credentialed requests.
2. The [auth routes](backend/app/api/v1/endpoints/auth.py#L170) apply rate limits. Email login rejects invalid credentials and inactive accounts with the same response. [Password handling](backend/app/core/security.py#L70) uses bcrypt with a tagged digest for new passwords beyond bcrypt's byte limit. Existing hashes remain usable.
3. After successful sign-in, the [issuer](backend/app/api/v1/endpoints/auth.py#L104) commits a fresh refresh family. The API returns a short-lived bearer access token. The host-only `lattice_refresh` cookie has path `/api/v1/auth`, HttpOnly, SameSite=Lax and [Secure outside local development and tests](backend/app/core/config.py#L73). [Cookie settings](backend/app/api/v1/endpoints/auth.py#L43) omit Max-Age on shared devices. The [default lifetimes](backend/app/core/config.py#L67) are 30 minutes for access and 30 days per refresh credential. Rotation renews this window. It is a sliding expiry.
4. [Protected requests](src/api.ts#L147) use the in-memory bearer token. [FastAPI dependencies](backend/app/api/deps.py#L22) validate the access token, active user and a live refresh family belonging to that user when the token carries a session ID. Admin access needs the persisted superuser flag. [Automatic promotion](backend/app/api/v1/endpoints/auth.py#L122) requires a verified address on the operator's admin list.
5. On a 401 the client can [renew once](src/api.ts#L123) and retry the original request once. It shares an in-flight refresh within the tab and uses Web Locks across tabs when available. The [refresh route](backend/app/api/v1/endpoints/auth.py#L242) checks the expected account ID before rotating. The [refresh store](backend/app/crud/refresh_token.py#L19) keeps digests of opaque credentials, locks the selected row for rotation and revokes the family on reuse. A lost response or overlapping rotations in browsers without Web Locks can require a fresh sign-in.
6. [Explicit logout](src/context/AuthContext.tsx#L171) clears the local account session and scoped progress cache. [Server logout](backend/app/api/v1/endpoints/auth.py#L272) revokes the matching family and expires its cookie. An account mismatch leaves the other account's session alone. If the server cannot be reached, a warning tells the learner to clear site cookies before leaving a shared computer. Local sign-out alone cannot revoke a server session.

An outage during account restoration keeps the hint and unsynced progress for a retry. Restoring an account after a full reload requires connectivity. [Storage events and session expiry](src/context/AuthContext.tsx#L104) end stale sessions. Shared-device expiry clears the tab's progress cache. A private device can retain its account-scoped pending work after expiry to support a later sign-in.

## Google registration and returning students

Both Google buttons use the existing [Authlib Google client](backend/app/core/oauth.py#L8). Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the server only. For a local browser at `http://localhost:3002`, use the following mapping.

| Setting or route | Local value |
| --- | --- |
| `FRONTEND_URL` and trusted browser origin | `http://localhost:3002` |
| `GOOGLE_REDIRECT_URI` and registered Google web client redirect URI | `http://localhost:3002/api/v1/auth/google/callback` |
| `VITE_API_BASE_URL` | Leave empty to use the frontend's `/api/v1` proxy |
| Final browser route | `http://localhost:3002/auth/callback` |

For a hosted site use its public HTTPS origin and register the exact public API callback. Serve that callback through the API proxy and the separate browser callback through the SPA fallback. Keep `FRONTEND_URL` equal to the origin where sign-in starts. [The return-origin check](backend/app/api/v1/endpoints/auth.py#L67) defaults to it when the browser omits Origin and Referer. A different return origin cannot read this tab's pending intent. Keep localhost and numeric loopback addresses consistent. A direct cross-site API override is unsuitable for this Lax cookie flow.

1. [GoogleButton](src/pages/auth/GoogleButton.tsx#L21) checks [provider status](src/api.ts#L234) and compares the public callback hostname and protocol with the API the browser sees. The check establishes configuration presence and host compatibility only. It cannot prove Google accepted the registered URL or that the client credentials work.
2. A [ten-minute tab intent](src/session.ts#L28) records the shared-device choice and expiry. [Google start](backend/app/api/v1/endpoints/auth.py#L614) stores the approved return origin and device choice. [Starlette session middleware](backend/app/main.py#L107) maintains the signed `lattice_oauth` state cookie for ten minutes at `/api/v1/auth/google`. The client requests OpenID, email and profile scopes.
3. At the [provider callback](backend/app/api/v1/endpoints/auth.py#L629), Authlib handles the authorization response and state. Lattice requires a valid provider subject and a verified email. It resumes the account by Google subject or creates one when the address is free. An existing address with a different identity requires the original sign-in method. There is no automatic account merge.
4. The API issues a refresh cookie and redirects to `/auth/callback`. The [browser callback](src/context/AuthContext.tsx#L197) consumes the intent, exchanges the cookie for an in-memory session and checks the profile. No Lattice credential is appended to the SPA URL. The provider's own API callback can carry a short-lived authorization code and state. Exclude callback queries, referers, cookies, headers and bodies from hosting logs, diagnostics and analytics.

Use independent stable signing values for `SECRET_KEY` and `SESSION_SECRET_KEY` across all workers serving the same environment. [Local automatic keys](backend/app/core/config.py#L89) can change on restart or differ between workers, breaking session restoration and pending OAuth flows. Never put these values in Vite variables.

## Transfer, recovery and compatibility

- [Guest transfer](src/components/GuestUpgradeModal.tsx#L158) requires explicit approval to send progress, notes and study settings to a new email account. A separate Google or email login does not request a merge. Exiting an ordinary guest session preserves local work. Clear guest progress separately to remove it.
- [Verification](backend/app/api/v1/endpoints/auth.py#L139) and [password reset](backend/app/api/v1/endpoints/auth.py#L390) send a clean page link and a separate code for the learner to paste. The default validity periods are [24 hours and 60 minutes](backend/app/core/config.py#L310), respectively. [Code storage](backend/app/crud/email_token.py#L37) uses digests and consumes each unexpired code once for the intended purpose. Password recovery accepts requests generically and sends mail for active password accounts. Mail delivery needs working SMTP. Successful [password reset](backend/app/api/v1/endpoints/auth.py#L441) revokes the user's refresh families.
- Existing verification emails still have a [legacy GET handler](backend/app/api/v1/endpoints/auth.py#L522). The [password reset page](src/pages/auth/ResetPassword.tsx#L12) reads legacy fragments and removes them from the address bar. Do not issue new links carrying codes.
- Existing v1 clients omitting the session header can still receive an explicit token pair. They must supply a refresh credential in the body to refresh or log out. [Browser mode rejects mixed methods](backend/app/api/v1/endpoints/auth.py#L55). The [form login](backend/app/api/v1/endpoints/auth.py#L220) returns only an access token. The [server guest and upgrade endpoints](backend/app/api/v1/endpoints/auth.py#L293) and [exchange endpoint](backend/app/api/v1/endpoints/auth.py#L349) remain for compatibility. Old access tokens without a session ID remain subject to their original expiry and account checks. Family revocation cannot immediately invalidate those older access tokens.
- Use [session regressions](backend/tests/test_sessions.py#L35), [browser context tests](src/context/AuthContext.test.tsx) and [the isolated student journey](e2e/student_journey.py) to check behavior. A live Google return, hosted cookie delivery and SMTP receipt require separate checks on the configured installation.
