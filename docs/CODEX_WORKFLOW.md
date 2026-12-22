# Engineering with Codex on Lattice

Start a task at the candidate commit. Record its SHA, task ID, writable files and expected test result. Use the [implementation plan](IMPLEMENTATION_PLAN.md) for acceptance criteria and [root instructions](../AGENTS.md) for commands. Read the scoped instructions when working from the repository root.

## Prepare the cloud environment

Select the repository and branch and match the exact Node and Python versions in [CI](../.github/workflows/ci.yml). Supply PostgreSQL 16 server and client binaries and a C compiler/libpq toolchain in the environment image. Keep Docker image builds on a runner with a Docker daemon. The cloud setup phase can install dependencies before the agent runs with restricted internet access. Use a fresh virtual environment outside the checkout. Re-run setup on cached environments after a lock or requirements change. [Cloud environment configuration](https://learn.chatgpt.com/docs/environments/cloud-environment)

Example Linux setup from the repository root:

```bash
set -eu
node --version
python --version
pg_config --version
npm ci --include=dev
python -m venv /tmp/lattice-cloud-venv
/tmp/lattice-cloud-venv/bin/python -m pip install -r backend/requirements-dev.txt
```

Use a repository checkout with no developer environment files or deployment credentials. Configure only synthetic test settings in the agent environment. Setup-shell exports do not persist across cloud phases. Keep dependency cache entries separate from database state. If a runtime or a dependency cannot be installed, record the failing version and leave that check open.

The four project playbooks live under the requested `.codex/skills/` path. Root AGENTS.md links to each one for direct use. For automatic discovery on a Linux cloud checkout, run the following during setup. The links belong to the ephemeral environment. [Skill discovery](https://learn.chatgpt.com/docs/build-skills)

```bash
mkdir -p .agents/skills
for playbook in audit-remediation test-harness student-ux-review release-checker; do
  test -f ".codex/skills/$playbook/SKILL.md"
  if [ ! -e ".agents/skills/$playbook" ]; then
    ln -s "../../.codex/skills/$playbook" ".agents/skills/$playbook"
  fi
done
```

## Run isolated API tests

Run this Bash block from the root in a Linux test container with PostgreSQL 16 installed. It creates a private, socket-only cluster per execution. Its role has no privileges outside that cluster. Root-run containers need the local `postgres` service account and `runuser`. Keep real provider keys, mail and monitoring configuration out of the container. The AI tests replace `call_groq_chat` with a fake at the test seam in `backend/tests/test_ai_endpoint.py`.

```bash
(
  set -eu
  export PATH="/tmp/lattice-cloud-venv/bin:$(pg_config --bindir):$PATH"
  pgroot=$(mktemp -d /tmp/lattice-pg.XXXXXXXX)
  as_pg=()
  if [ "$(id -u)" = 0 ]; then
    chown postgres "$pgroot"
    as_pg=(runuser -u postgres --)
  fi
  "${as_pg[@]}" initdb -D "$pgroot/data" -U lattice_ci --auth-local=trust --auth-host=reject >/dev/null
  "${as_pg[@]}" pg_ctl -D "$pgroot/data" -l "$pgroot/server.log" \
    -o "-k $pgroot -c listen_addresses=''" -w start
  trap '"${as_pg[@]}" pg_ctl -D "$pgroot/data" -m fast -w stop' EXIT
  "${as_pg[@]}" createdb -h "$pgroot" -U lattice_ci lattice_ci
  export ENVIRONMENT=test SCHEDULER_ENABLED=false RATE_LIMIT_ENABLED=false
  export EMAIL_HOST='' GROQ_API_KEY='' SENTRY_DSN=''
  export DATABASE_URL="postgresql://lattice_ci@localhost/lattice_ci?host=$pgroot"
  cd backend
  python release.py --seed
  python release.py --check
  python -m alembic current
  python -m pytest tests -q --cov=app --cov-report=term-missing --cov-fail-under=80
)
```

End the disposable container after the task. Use a separate test cluster for each migration, restore or concurrent quota suite. Test rate limiting with dedicated settings and an isolated Redis instance because the general pytest fixture disables the limiter. The root AI utility scripts are outside the automated suite.

## Dispatch by file ownership

| Dispatch window | Work owners | Integration boundary |
| --- | --- | --- |
| First Phase 1 wave | 1.1 owns runtime/dependency manifests and CI. 1.3 owns DB migration and seed startup. 1.5 owns sensitive log handling and tests. | Give `backend/entrypoint.sh` to 1.3. Agree the access-log configuration hook with 1.5 up front. The 1.1 owner merges any runtime Dockerfile changes. Each owner returns their diff and independent checks. |
| Staging and telemetry | 1.2 owns edge routing, health probes and host settings. 1.4 integrates release/source-map telemetry after the runtime and routing contracts settle. | Have one owner apply shared pipeline, image or hosting config edits after reconciling the slices. Run direct API and proxied browser probes. |
| Security and AI | Split 2.1 session work from 2.3 query/index analysis. Coordinate 2.2 with auth and progress owners. Sequence 2.4 budget reservations before 2.5 streaming, then collect 2.6 coverage. | Assign one author the Alembic head and one the shared API client for each merge. Use independently committed sessions for concurrency checks. |
| Student product | Separate diagnostic, mastery, public profile and offline work according to dependencies in Phase 3. Prototype the route-specific UI independently once API fixtures are agreed. | A single integrator owns `src/routes.tsx`, progress schema/context and migration ordering. Keep fixtures test-only. Run both viewport journeys after integration. |
| Campus beta | Split 4.2 load/cost measurement from 4.3 recovery once their prerequisites pass. 4.1 owns cohort/feedback instrumentation and 4.4 adjudicates gates. | Use separate disposable load and restore DBs. Publish gate evidence against the same release candidate. |

For every wave, work from the same parent commit in separate worktrees or cloud tasks. Each agent returns the starting SHA, changed files, tests, outcome and open dependencies. The integrator reviews overlap, merges in dependency order and reruns affected suites on the combined SHA. A “parallelizable” task still waits for every listed dependency.

## GitHub and Sentry triage

Use a repository-scoped GitHub connection to read the failing check, candidate commit and linked issue. Use a project-scoped Sentry connection, when authorized, to retrieve the release, environment, event ID and sanitized stack frame. Match the frame to the same Git SHA and request ID. Use synthetic inputs to write a failing regression and verify the fix. Restrict the PR description to sanitized symptoms, changed behavior and tests. Request authorization before posting externally, enabling a paid integration or changing production credentials. Confirm the event resolves in the next staged release before closing it. [MCP configuration](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

## Operator handoff

Require the relevant CI jobs in branch protection and keep previews on isolated staging data and origins. Configure release-scoped source-map upload credentials in the trusted build environment only. Keep them out of `VITE_*`. The operator owns SMTP delivery, provider budgets, backup retention and the scratch restore record. Record check URLs, dates, release SHA and sanitized outcomes. The checked-in workflow does not configure hosting dashboards or execute a deployment.
