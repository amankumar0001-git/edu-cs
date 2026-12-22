---
name: student-ux-review
description: Review Lattice student journeys at 360px and desktop widths for accessibility, bandwidth, progress recovery and learning outcomes.
---

# Student UX review

Use a credential-free build, disposable accounts and seeded curriculum. Record the commit and browser. Start at the first visit and time signup through opening the recommended node. Capture the first point where the student cannot continue unaided.

| Check | Evidence to collect |
| --- | --- |
| Small and large screens | At 360px and 1280px or wider, open the curriculum, graph, subject drawer, quiz and tutor. Check horizontal overflow, sticky controls, software keyboard overlap, readable labels and access to every graph action. Save a screenshot for each defect. |
| Keyboard and semantics | Tab from the header through navigation, open the drawer and tutor, activate node and quiz actions with the keyboard, close via Escape, and check focus restoration. Examine accessible names, visible focus, status announcements and reduced-motion behavior. |
| Contrast | Measure normal text against its rendered background at 4.5:1, and large text and meaningful controls at 3:1. Include dark mode, muted notes, focus and error states. |
| Slow and interrupted sessions | Throttle the first visit, then lose the network during a save. Inspect loading, empty, retry and conflict states. Reload and reconnect. Confirm the saved checkpoint and feedback agree with the API and another account cannot see the first account's state. |
| Curriculum and tutor | Follow a prerequisite into a lesson, request a hint, complete the checkpoint and open the next due review. Verify linked nodes exist and the interface distinguishes demonstrated mastery from self-reported completion. |
| Browser health | Collect page exceptions, console errors and failed network requests. Record route, viewport, steps, expected and observed outcome for each issue. Use fabricated content in screenshots. |

Run the nearest existing Vitest interaction suite and the Playwright journey once the roadmap adds it. Record observed gaps explicitly when the harness, an accessible alternative or a planned learning step is absent.
