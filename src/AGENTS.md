# Frontend instructions

Work from the repository root. The React/Vite frontend owns the root npm package and lockfile. Use [root instructions](../AGENTS.md) for dependency versions and the backend contract.

## Commands

Use a credential-free checkout. Vite and Vitest can load environment files during startup.

| Action | Command |
| --- | --- |
| Install including build tools | `npm ci --include=dev` |
| Start the Vite development server on port 3002 | `npm run dev` |
| Check TypeScript | `npm run lint` (the script runs `tsc --noEmit`) |
| Run all frontend tests | `npm test` |
| Run API/session tests | `npm test -- src/api.test.ts src/api.auth.test.ts` |
| Run progress and modal tests | `npm test -- src/context/AppDataContext.test.tsx src/components/useModalA11y.test.tsx` |
| Run coverage with configured thresholds | `npm run test:coverage` |
| Build and serve the production bundle locally | `npm run build`, then `npm run preview` |

## Route and data ownership

- Register pages in `routes.tsx`. Keep route-level lazy imports, Suspense, the global error boundary in `main.tsx`, and public, student and admin layout boundaries. Preserve deep links to an open subject and browser Back.
- Reuse the HTTP base and session client in `api.ts`. `VITE_API_BASE_URL` is the active override and includes the version prefix. `curriculum/api.ts` imports the same base. Keep browser inputs public. Send provider requests through FastAPI.
- Treat `ProtectedRoute` and `AdminRoute` as navigation guards. Enforce ownership and roles in FastAPI. Derive error text from the documented response, expose actionable retry and avoid rendering raw service/provider diagnostics.
- Keep `AppDataContext.tsx` as the owner of learner progress, hydration and synchronization. Prefer its narrow hooks and selectors. Preserve user-scoped storage, legacy progress, version conflicts and optimistic edits across reloads and user switches. Exercise simultaneous edits and disconnect/reconnect paths for changes here.
- Preserve the PWA's separation between public learning data and private API responses. Allow-list any new public curriculum cache by route, method and content version. On sign-out clear account-scoped cached data and pending work as required by the session design.

## Student interface and tests

- Reuse `ui/` controls, `index.css` theme variables, `useModalA11y` and the reduced-motion patterns in `curriculum/`. Provide a purposeful loading, empty, error, retry or pending state for each asynchronous interaction.
- Exercise a keyboard journey from dashboard to subject and back. Check visible focus, drawer and modal focus restoration, accessible names and progress announcements. Verify text contrast in both themes.
- Check the production build at **360px** and **1280px or wider**. Check horizontal page overflow, wrapped text, graph/list parity and keyboard reachability at both widths. Record the tested route, data state, viewport and console errors.
- Add tests beside the changed module. Use Vitest/Testing Library for states and interactions. Use an isolated API and test doubles for AI. For planned browser journeys, follow the [test-harness](../.codex/skills/test-harness/SKILL.md) and [student UX](../.codex/skills/student-ux-review/SKILL.md) playbooks.
