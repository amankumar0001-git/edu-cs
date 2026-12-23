<h1 align="center">
  <picture>
    <source media="(max-width: 620px)" srcset="docs/readme/lattice-small.svg">
    <img src="docs/readme/lattice.svg" width="100%" alt="Lattice — Computer science, mapped. 4 tracks, 29 subjects, 817 lessons.">
  </picture>
</h1>

<p align="center">
  <strong>Lattice is a visual study guide for computer science, AI and robotics.</strong><br>
  See what a subject builds on, try a lesson and decide what to study next.
</p>

<p align="center">
  <a href="https://latticeedu.vercel.app/"><strong>Open&nbsp;Lattice&nbsp;↗</strong></a> &nbsp;
  <a href="#try-the-first-lesson">Try&nbsp;a&nbsp;lesson</a> &nbsp;
  <a href="#run-locally">Run&nbsp;locally</a>
</p>

## What comes before machine learning?

If you already know how to code, where should you spend your next hour? Open **Curriculum** and follow the arrows back from Machine Learning. You can preview any subject along the way.

<picture>
  <source media="(max-width: 620px)" srcset="docs/readme/prerequisites-small.svg">
  <img src="docs/readme/prerequisites.svg" width="100%" alt="Programming and discrete math lead to data structures and algorithms. Discrete math also leads to probability and statistics. Single-variable calculus leads to linear algebra and multivariable calculus. All four prepare you for machine learning.">
</picture>

**If algorithms and probability are both new to you, start with discrete math.** It prepares you for both branches. You can study calculus in parallel.

<details>
<summary><strong>Explore all 29 subjects</strong></summary>

The [bundled curriculum](src/curriculum/catalog.json) contains **253 chapters and 817 lessons**. The arrows above show just one part of the map.

| Track | Subjects |
| --- | --- |
| **Foundations** | Introduction to Programming · Single-Variable Calculus · Discrete Mathematics · Multivariable Calculus · Linear Algebra · Probability & Statistics |
| **Core CS** | Data Structures & Algorithms · Computer Systems & Architecture · Operating Systems · Computer Networking · Databases · Theory of Computation · Software Engineering · Compilers · Distributed Systems |
| **AI & ML** | Classical Artificial Intelligence · Machine Learning · Deep Learning · Natural Language Processing · Computer Vision · Reinforcement Learning |
| **Robotics** | Robot Kinematics · Robot Dynamics · Control Theory · Motion Planning & Navigation · Perception for Robotics · State Estimation & SLAM · ROS & Systems Integration · Learning-based Robotics |

</details>

## Try the first lesson

**Introduction to Programming · The Unix Shell and Command Composition**

A file contains three lines, `pear`, `apple` and `pear`, in that order. The pipe `|` sends the output of one command to the next. **What does `sort | uniq` print?**

<img src="docs/readme/shell.svg" width="100%" alt="Three input lines, pear, apple, pear, flow through sort and then uniq. Predict the output.">

<details>
<summary>Show a hint</summary>

`uniq` only collapses **adjacent** duplicates. Write the three lines in alphabetical order. Which two are now neighbors?

</details>

<details>
<summary><strong>Check your answer</strong></summary>

```text
apple
pear
```

`sort` puts the pears next to each other, so `uniq` keeps one. Reverse the commands and both pears survive. When `uniq` runs first, the apple still separates them.

</details>

In [Lattice](https://latticeedu.vercel.app/), choose **Start first lesson** to try the [worked example](src/curriculum/openingExamples.ts). Continue as a guest without an account. Guest progress stays in your browser. On a shared device, select **I'm using a shared device** to keep it in the current tab.

## What will you build?

Choose from **145 project ideas** and track each one from **Idea → Building → Shipped**. Here’s one project from each track.

| Track | Project |
| :--- | :--- |
| <img src="docs/readme/foundations.svg" width="42" alt=""><br>**Foundations** | **Command-line calculator** · Parse input, handle errors and keep the calculator running until the user quits. |
| <img src="docs/readme/core.svg" width="42" alt=""><br>**Core CS** | **Unix shell in C** · Implement the pipe from the first lesson, then add redirection and background jobs. |
| <img src="docs/readme/ai.svg" width="42" alt=""><br>**AI & ML** | **Regression from scratch** · Implement gradient descent in NumPy and plot how the error changes as your model gets more complex. |
| <img src="docs/readme/robotics.svg" width="42" alt=""><br>**Robotics** | **Robot path planner** · Run Dijkstra’s algorithm and A* on the same maze. Compare the routes and how many cells each algorithm explores. |

### Between study sessions

- **Plan** a week around your goal and the hours you actually have.
- **Revise** missed questions and due topics. Rate each recall attempt to schedule the next review.
- **Open Insights** to see your study streak and which subjects need more attention.

Practice and quizzes run locally. Signed-in learners can also ask the optional online tutor for help when the server has a Groq key.

## Run locally

For the guest experience, use **Node.js 24.14.0**. No database or API keys are required. Run these commands from the repository root.

```sh
npm ci --include=dev
npm run dev
```

Open [localhost:3002](http://localhost:3002) and select **Start first lesson**.

<details>
<summary><strong>Run the full stack with Docker Compose</strong></summary>

Create a private `.env` in the repository root using [`.env.example`](.env.example) as a guide. Set `POSTGRES_PASSWORD` to a unique value for a new database. For an existing volume, use its current password and follow the [release procedure](docs/OPERATIONS.md). Keep secrets out of `VITE_` variables and both tracked templates.

Stop the Vite dev server first. **For a new, empty database only**, run the initial seed and start the services.

```sh
# macOS or Linux
SEED_ON_START=true docker compose up --build -d
```

```powershell
# Windows PowerShell
$env:SEED_ON_START = "true"
try { docker compose up --build -d } finally { Remove-Item Env:SEED_ON_START }
```

On later starts run `docker compose up -d`. The release service applies migrations before the API starts. The app uses port `3002`, FastAPI uses `8010` and PostgreSQL uses `5434` on the host. Check [API readiness](http://127.0.0.1:8010/readyz).

See [environment setup](ENVIRONMENT_SETUP.md) for native Python 3.11.14 development, Google sign-in, email and the optional online tutor.

</details>

<details>
<summary><strong>Find the code and run checks</strong></summary>

The [architecture guide](docs/ARCHITECTURE.md) explains how the frontend, API and database work together.

| Area | Start here |
| --- | --- |
| React 19 · TypeScript · Vite | [Routes](src/routes.tsx) · [API client](src/api.ts) · [Learning interface](src/curriculum/) |
| Study logic | [Recommendations](src/curriculum/recommend.ts) · [Weekly planning](src/curriculum/planner.ts) · [Spaced repetition](src/curriculum/spacedRepetition.ts) |
| FastAPI · PostgreSQL | [API routes](backend/app/api/v1/api.py) · [Settings](backend/app/core/config.py) · [Curriculum](backend/curriculum/) · [Migrations](backend/alembic/) |
| Delivery | [Compose](docker-compose.yml) · [Nginx](nginx.conf) · [Vercel rewrites](vercel.json) · [CI](.github/workflows/ci.yml) |

From the root, run `npm run lint`, `npm test` and `npm run build`. The frontend uses the same-origin `/api/v1` path. Vite proxies requests in development and Nginx does so in Compose.

From `backend/`, use an active virtual environment with `python -m pip install -r requirements-dev.txt`. Run `python -m ruff check .` and `python -m mypy app`. Follow the [isolated test setup](docs/CODEX_WORKFLOW.md) before running `python -m pytest tests -q` against a **fresh, seeded disposable database**.

Before committing, run `python -I scripts/check_secrets.py` from the root to check staged content.

</details>

---

<p align="center">
  <a href="ENVIRONMENT_SETUP.md">Setup</a> &nbsp; · &nbsp;
  <a href="PRIVACY_DATA_FLOW.md">Data flow</a> &nbsp; · &nbsp;
  <a href="SECURITY_REVIEW.md">Security</a> &nbsp; · &nbsp;
  <a href="TEST_RESULTS.md">Test results</a> &nbsp; · &nbsp;
  <a href="PRODUCTION_CHECKLIST.md">Deployment</a> &nbsp; · &nbsp;
  <a href="docs/FEATURE_BACKLOG.md">Roadmap</a>
</p>
