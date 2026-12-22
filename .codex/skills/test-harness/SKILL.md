---
name: test-harness
description: Design and run Lattice unit, PostgreSQL API integration and mobile or desktop journey tests for implementation and regression work.
---

# Test harness

- Pick the layer that observes the defect. For pure graph, planner or revision logic, use Vitest beside the TypeScript module. For a React interaction, render through the existing providers using Testing Library. Run `npm test -- src/curriculum/graphLayout.test.ts` from the root as a focused example. Use `npm run test:coverage` for the frontend gate.
- Use a clean source checkout with no environment files. Provision a unique PostgreSQL service/database per job. Export synthetic settings before Python imports, disable the scheduler and configure external services as absent. See `docs/CODEX_WORKFLOW.md`. The fixture in `backend/tests/conftest.py` creates schema and uses savepoints. Keep the original DB URL out of test output. Test Alembic against a fresh database because ORM table creation alone cannot verify migrations.
- From `backend/`, run `python -m pytest tests/test_ai_endpoint.py -q` for the tutor. Follow its monkeypatch of `call_groq_chat`. Record fake calls to verify model choice, budgets, deadlines and the number of upstream attempts. Simulate usage, invalid provider output, timeout and disconnect. Keep synthetic adapters in test scope.
- For protected writes, test unauthenticated, wrong-owner, inactive, non-admin and valid cases as applicable. Compare before/after rows on failure. For counters, refresh rotation and progress conflicts, use independent committed transactions in a disposable DB and synchronize the operations. A single savepoint fixture cannot establish cross-worker behavior.
- For Playwright work, add a pinned test runner and a test-only base URL in the assigned roadmap task. Start a clean browser context against disposable services. Visit the actual entry route, complete signup or guest entry, open a curriculum node, answer a checkpoint, save progress and reload. Include a provider failure, offline/retry, keyboard-only completion and logout/account separation. Capture console errors, failed responses and traces for failures, with synthetic data only.
- Repeat the journey at 360px and at least 1280px. Fail on lost progress, unexpected page errors, or an API response replaced by the SPA shell. Report test counts, coverage by critical module and unexecuted layers.
