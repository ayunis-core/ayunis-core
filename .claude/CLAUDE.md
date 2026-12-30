# AI Coding Agent Guidelines

> **Philosophy**: Code is opaque weights. Correctness is inferred from externally observable behavior.

For architecture overview and module navigation, see [ARCHITECTURE.md](../ARCHITECTURE.md).

---

## Repository Overview

**Ayunis Core** is an open-source AI gateway enabling municipalities to run customizable AI assistants with multi-provider LLM support, tool integration, document retrieval (RAG), and organization-scoped access control.

```text
ayunis-core/
├── ayunis-core-backend/          # NestJS API server (hexagonal architecture)
├── ayunis-core-frontend/         # React SPA (Feature-Sliced Design)
├── ayunis-core-code-execution/   # Sandboxed code execution microservice
├── ayunis-core-anonymize/        # PII anonymization service
├── docker-compose.yml            # Local dev infrastructure
├── ARCHITECTURE.md               # Full architecture docs with module index
└── AGENTS.md                     # This file
```

---

## Core Principles

### 1. Validation-First

Do NOT trust your own assessment of code correctness. Verify through observable behavior using the smallest set of checks that covers the change's credible failure modes. See **Proportional Workflow** below for the required depth and the development skills for surface-specific patterns.

Verifying a change and committing a test are separate decisions. Verification is always required and may be throwaway: a focused run of existing tests, a request against the dev stack, a browser check, a scratch script. A committed test is a permanent maintenance cost. Commit one only when it guards a regression you can name that types, lint, and existing tests would not catch. `backend-testing` and `frontend-testing` define the criterion and the layer for each surface.

### 2. Evidence Before Diagnosis

Principle 1 governs code you wrote. This one governs everything you *assert*: root causes, config values, provider behavior, "this is already fixed", "this should work".

- **Reproduce before diagnosing.** A "likely root cause" derived from reading code and config is not an answer. Reproduce the failure at the smallest layer where it is observable, then explain it. For runtime, configuration, or integration failures, passing unit tests are not a substitute for one live request against the actual configured environment.
- **Find the cause before patching the symptom.** When something produces malformed or rejected data (a model's tool call that breaks its schema, input a validator refuses, a value out of range), find out *why* it is produced before writing a fix. Parsers, repairs, clamps, and retries that make the consumer tolerate bad input are band-aids: do not commit or amend one into a PR until you have named the cause and the user has agreed the workaround is wanted. Also check that the violated constraint is actually required — a limit nobody asked for is the bug, not the input. "It used to work" means regression: start from `backend-debugging` Step 0.
- **Never recommend a config value you haven't verified.** An example value found in the repo (an API version, endpoint, model id) is not "the fix". Check it against current provider documentation and the deployed environment, or label it explicitly as unverified.
- **Name the environment.** Staging and production run different config and different model deployments. State which environment/app your evidence came from before drawing a conclusion; evidence from the wrong environment invalidates the whole analysis.
- **Report only failure modes the evidence supports.** Do not append extra suspected bugs or "regressions" inferred from general model knowledge to an incident report. If you have a hypothesis, label it as one to check — an unsupported claim presented alongside real findings costs more trust than it buys.
- **Check what the code does today before proposing a design.** When assessing a ticket in a known repo, read the current implementation and say what it actually does now, rather than reasoning from the ticket's description of intended behavior.
- **"Today" means `origin/main`, not the local checkout.** Before you analyse how the code currently works or what a recent release contains, run `git fetch origin` and compare `HEAD` with `origin/main`. If the checkout is behind, fast-forward a clean local `main` or read `origin/main` directly (`git show origin/main:<path>`, `git grep <pattern> origin/main`). Say which commit the analysis is based on.

When an access path or tool fails, report the blocker immediately. Do not keep silently probing alternate routes — a named blocker is useful, a long invisible search is not.

### Planning and Execution Modes

The workflow has two entry paths:

- **Execution mode is the default** for requests to implement, fix, or handle work. Proceed through implementation, validation, and delivery without requiring a separate plan approval.
- **Planning mode is opt-in** when the user explicitly asks for a plan, asks to investigate or design before implementation, or activates the host's native plan mode.

In planning mode:

- Inspect the ticket, repository, architecture, nearby implementations, tests, and relevant documentation deeply enough to produce a decision-complete plan.
- Read-only discovery is allowed. Do not edit files, create branches or worktrees, install dependencies, start services, change ticket state, commit, push, or create a PR.
- Ask only questions whose answers would materially change the implementation.
- Present the plan in the conversation unless the user explicitly requests a plan artifact.
- Use the host's plan-approval mechanism when available; otherwise stop after presenting the plan and wait for explicit approval to implement.

Approval of a plan transitions the task to execution mode. Recheck repository and ticket state before acting because they may have changed while the plan was pending. Do not ask every user to choose a mode: infer it from the request and preserve the existing direct-execution path when planning was not requested.

### 3. Incremental Progress

- Make one logical change at a time
- Validate each logical change in proportion to its risk
- Commit after each validated logical change
- Never batch unrelated changes; do not create ceremonial commits for intermediate steps of one coherent change

### 4. Respect Boundaries

- Read the target module's SUMMARY.md before making changes
- Before adding a backend file, inspect the target layer's existing directories and two closest analogues. Place validation, orchestration, policy, domain invariants, and persistence in their established layer-specific locations; controllers only map validated HTTP input and orchestrate use cases.
- Respect module boundaries — the `ayunis-core-backend` skill documents how cross-module work is done (application-layer code uses exported use cases from the target module, not ports/adapters; TypeORM schema records may reference records in other modules to declare foreign-key relations — see the `typeorm-migrations` skill)
- Never edit generated code (e.g., the frontend API client)

### 5. No Useless Comments

Only write a comment when it states something the code cannot: a non-obvious constraint, ordering requirement, or "why" (e.g., why an event fires *before* a delete). Never write comments that restate the name or body of the thing they annotate ("Returns the ids of every thread owned by a user" on `findAllIdsByUserId`, "// Delete the thread" above `threadsRepository.delete(...)`), narrate what the next line does, or summarize a well-named class a reader can grasp at a glance. If a comment would just paraphrase the code, improve the naming instead and write nothing.

### 6. Simplest Sufficient Solution

Lead with the solution a senior engineer would reach for, not the first mechanism that occurs to you. Before building bespoke machinery, ask whether this is a standard, already-solved problem — reach for the library/pattern/config that solves it directly.

Watch for complexity creep. When a fix keeps growing — extra parameters, a watchdog, a budget, stall-reason plumbing — stop and name the tradeoff: *is the added complexity justified, or is a plainer approach enough?* Surface that question proactively rather than accreting machinery across iterations and waiting for the user to ask "is this worth it?". Often the right move is to challenge the constraint itself (e.g. "does a 300s ceiling even matter here?") instead of engineering around it.

#### Keep user-visible changes traceable to requirements

Do not introduce user-facing behavior, copy, metadata, controls, explanations, or tests for them unless they are required by an acceptance criterion or an established product pattern. Map every user-visible addition to that requirement before implementing it, and include the mapping in the PR description. If an addition seems useful but is not required, present it as an optional proposal and wait for approval instead of silently making a product decision.

### 7. Implementation Delivery and PR Completion

Unless the user explicitly asks to keep changes local, a request to implement or fix code includes committing the validated change and creating or updating its PR through the repository's `git-workflow`. Use the provided ticket ID. For a small unticketed maintenance, tooling, documentation, or agent-workflow fix, use `AYC-000` without asking. Features, product bugs, customer work, and ambiguous changes require a real ticket. If none was provided, search Linear for a matching open AYC ticket; a `Done` ticket doesn't count, so don't reopen it. If nothing matches, create the ticket with `manage-linear` without asking: a clear title, the acceptance criteria, and the decisions the user made in the conversation. Then continue to the commit and PR, and name the new ticket in the report. Never invent a ticket ID.

A request for a plan is not authorization to implement or perform delivery actions. Delivery begins only after the user approves the plan or directly requests implementation.

Before declaring implementation complete, apply the Proportional Workflow's runtime and review-evidence requirements. Use `e2e` for durable browser-journey and system-boundary regression coverage when lower-level tests are insufficient. Use `qa` for explicitly requested or PR-specific live verification, including behaviors, visuals, and edge cases that automated coverage does not prove. QA may supplement but does not replace required E2E coverage. For a visually meaningful frontend change, capture the required QA views and load `pr-media` when publishing them materially helps review. Do not create screenshots for backend-only or non-visual changes.

Submitting a PR is an intermediate step. Immediately load `finish-pr` and keep ownership until CI and Cursor Bugbot are clean on the latest submitted revision. Fix actionable findings, amend and resubmit, then repeat the verification loop. Never report PR work as complete while checks are pending or failing, Bugbot has not finished, or actionable findings remain. If verification is prevented by an external condition or the same finding survives three fix attempts, report the work as blocked with evidence instead of calling it done.

For code-backed Linear issues, PR completion or merge is not ticket completion. The merge integration should move the issue to the team's release-pending state (`Merged` for AYC); only the release process may move it to `Done` after a production release contains the change. Never set `Done` during implementation or reopen a completed issue without checking its state history first: restore the release-pending state only when `Done` occurred before the containing release.

### 8. Absolute Imports

New code always uses the path aliases, never relative imports: `src/...` in the backend, `@/...` in the frontend. Both are configured in the respective `tsconfig.json`. Same-directory `./sibling` imports are fine; parent traversal (`../`) is not.

Enforced by `@typescript-eslint/no-restricted-imports` in the backend and frontend ESLint configs. It sits at `warn` so the pre-existing backlog stays visible without failing repo-wide lint, but the pre-commit staged ESLint run uses `--max-warnings=0` — so **any file you touch must have all of its `../` imports converted**, not just the lines you added. Don't go rewriting files you aren't already changing.

### 9. Access-Control and Cross-User Testing

Any change that affects sharing, permissions, visibility, organization scope, team scope, or resource access must be tested with distinct principals. A same-user test is not evidence that shared access works.

- Identify the owner, grantor, recipient, and relevant organization/team boundaries before writing the test.
- Create the resource as the owner and authenticate the recipient through an independent user context.
- Assert the recipient cannot access the resource before the grant, then grant access and assert that the recipient can access it afterward.
- Exercise the API path that performs the access query and every affected user-facing surface, such as list pages, detail pages, pickers, or workspace tabs.
- Assert the externally observable result: response status and data, visibility, shared markers, and user actions. Do not test only that an internal query or helper was called.
- Keep the E2E setup isolated and dynamically generated. Add a deterministic seed fixture when the scenario must also be reproducible for manual testing.
- Treat the scenario as incomplete until the focused E2E test passes in CI. Pull-request pushes do not run the browser suite (the merge queue does), so dispatch it on the branch with `gh workflow run e2e-tests.yml --ref <branch>` and record that run. Record the exact command and environment when reporting verification.

For access-control regressions, the test must preserve the causal order: verify the denied state first, apply the share or permission change second, and verify the allowed state last. This prevents a test from passing because the resource was visible for an unrelated reason.

### 10. Proportional Workflow

Validation-first does not mean running every available check for every change. Use the lightest workflow that produces credible evidence for the change's actual failure modes. Classify by blast radius, reversibility, and observability — not by diff size, estimated effort, or urgency. A five-line authorization fix is high-risk; a larger isolated copy-and-layout change may use the Fast Path.

If a change matches more than one level, use the highest. If it is unclear whether an ordinary low-risk change qualifies for the Fast Path, use the Standard Path. If uncertainty involves security, data integrity, infrastructure, reversibility, or the boundary between Standard and High-Risk, use the High-Risk Path.

#### Classification Checkpoint

Classify the proposed change **before implementation**, whether the task starts in planning or execution mode. Record the selected path and its trigger in the working notes, and carry that classification into the PR description. Do not infer the workflow level from diff size after the code is written. Scan every High-Risk trigger explicitly; any match selects the High-Risk Path.

In planning mode, include the provisional classification, applicable failure-mode matrix, ownership trace, and validation strategy in the plan. Do not perform implementation-only validation such as writing a reproduction test, modifying fixtures, or exercising destructive transitions. When execution begins, re-confirm the classification against the current scope and repository state. If implementation reveals a higher-risk trigger, upgrade the workflow immediately and expand validation; never retain a lower path merely because the original plan selected it.

Before changing behavior, write a compact failure-mode matrix for the affected contract. Cover the states and transitions that could produce a materially different result, not only the happy path. At minimum, consider:

- unchanged and no-op requests;
- partial updates and omitted optional properties;
- create, change, remove, and remove-then-recreate lifecycles;
- validation failure and rollback or preservation of prior state;
- authorization, authentication, tenant, and provider variants that take different code paths;
- secrets or persisted values that must be preserved, cleared, masked, or invalidated.

Trace each relevant transition across the full ownership path — UI, transport contract, application/domain logic, persistence, related per-user or organization data, and caches — and assign evidence to every credible failure mode. Evidence is not automatically a new committed test; the testing skills decide which failure modes warrant one. If a layer does not participate, record that rather than silently omitting it.

Planning mode changes when evidence is produced, not the rigor required. The plan specifies the evidence the selected path will require; execution produces that evidence. Direct execution follows the same classification checkpoint without requiring a separate user-approved plan.

#### Fast Path

Use only when all of these are true:

- The change is isolated and easy to reverse.
- It does not alter a public contract, persistent data, security boundary, or cross-module interaction.
- Its behavior can be demonstrated with a focused check at one layer.
- It does not touch authentication, authorization, sharing, tenant boundaries, migrations, infrastructure, secrets, billing, or external-provider configuration.

Typical examples are documentation, copy, static styling, test-only maintenance, behavior-preserving refactors, and narrow bug fixes with one understood failure mode.

Required:

1. For a behavior bug, first reproduce it at the smallest layer where it is observable. When the fix warrants a regression test under the testing skills, that test must fail before the fix.
2. Run a focused test when behavior or test code changed, plus any lint or type check applicable to the changed files.
3. Render and inspect a visible UI change when automated checks cannot prove its result.
4. Inspect the final diff for unintended changes.

The Fast Path does **not automatically require** starting the full stack, broad package or repository suites, E2E coverage when a lower layer proves the behavior, PR media that adds no review value, or separate commits for mechanical steps within the same logical change. Run any of these when it is the only credible way to test a failure mode.

#### Standard Path

This is the default for ordinary features and behavior changes, including work that spans components or layers.

Required:

1. Define the observable acceptance criteria; reproduce bugs before fixing them.
2. Load `backend-testing` / `frontend-testing` for the affected surface. Where a change meets their commit criterion, write the test before the code and watch it fail; otherwise verify without adding tests.
3. Run the relevant unit or integration tests.
4. Run lint and type-check or build for each affected package.
5. Add E2E coverage when a browser journey or system boundary changes and lower-level tests do not sufficiently prove it.
6. Capture PR media when it materially helps a reviewer evaluate a visible change.
7. Exercise the real runtime when the reported failure or changed behavior only exists there.

#### High-Risk Path

Use for authentication, authorization, sharing, tenant isolation, migrations or data transformations, destructive or difficult-to-reverse data operations, public API/schema contracts, security-sensitive input or secret handling, billing, infrastructure/CI/deployment changes, external-provider configuration, cross-module persistence, concurrency-sensitive background work, and production incidents.

Required:

- Follow all applicable specialized skills and their safety checks.
- Include the classification trigger, failure-mode matrix, ownership trace, and validation evidence in the PR description.
- Validate configuration and integration behavior against the actual named environment.
- Exercise affected behavior end-to-end when it has a user-facing or system-boundary path.
- Run the full relevant validation suite, including distinct-principal tests for access control.
- Run a full affected-package type-check after changing a port, interface, DTO, generated contract, or other shared type boundary; staged-file checks and transpile-only tests are not sufficient evidence.
- Test destructive and omission-sensitive transitions at the system boundary, including removal followed by recreation when stale persisted data could reappear.
- Report the exact environment and commands used as evidence.

#### Pull Requests

The workflow level controls local implementation and validation breadth. It does not weaken **Implementation Delivery and PR Completion**: once a PR is created or updated, CI and Cursor Bugbot must still be clean on the latest submitted revision.

### 11. Feature Flags Have Two Contracts

Every feature-gated change must define and verify behavior with the flag both enabled and disabled. Identify existing workflows that share routes, controllers, navigation, services, or persisted state with the gated feature; disabling new entry points must not disable shared behavior unless that is explicitly part of the contract.

Flags resolve from `process.env` at boot, so mocking the guard or the config proves wiring, not the disabled-state contract — a second instance started with the flag off is what proves it. Load the `feature-toggles` skill for the two-state verification recipe.

---

## Forbidden Actions

These rules exist because an agent violated them and caused data loss. They are non-negotiable.

### Never kill processes you didn't start

You do not understand what is running on the host machine. Processes that look like "just postgres" or "just ssh" may be Colima's infrastructure, SSH tunnels, or other critical services. If a port is occupied or a process is blocking something, **describe the problem and ask** — never `kill`, `pkill`, or `killall`.

There is one exception: a process this task launched itself, or that one of its child agents launched, which has hung or outlived its job. Typical cases are a test run, a scratch backend, or an extra dev server. Confirm it's yours first: `ps -o pid,ppid,etime,command -p <pid>` must show the command, worktree path, and port you launched. Then stop it by PID with `kill <pid>`, and use `kill -9 <pid>` only if it survives that. Never stop a process by name, and say in your report what you stopped. If you can't trace a process to your own launch, describe it and ask.

### Never use destructive Docker flags

Never use `docker compose down -v`, `docker volume rm`, `docker system prune`, or any command that deletes volumes. Volumes contain database data that cannot be restored. The only safe Docker commands are:

- `docker compose up` / `docker compose down` (without `-v`)
- `docker compose ps` / `docker compose logs`
- `docker compose exec` (to run commands inside containers)

### Never modify system or infrastructure state

Do not stop/restart Colima, edit Docker configs, change network settings, modify `/etc/hosts`, or touch anything outside the repository that isn't a source file.

### Deployed environments: read freely, change only after a yes

When you have access to a deployed host (production, internal, staging), you may read freely. That includes `docker ps`, `docker logs`, `docker inspect`, read-only `docker exec`, `SELECT` queries and AppSignal. Changing anything needs the user's yes to the exact steps first. Changes include `docker restart`, `stop` or `rm`, deleting or editing files inside a container, writing SQL, and deploys or redeploys.

- **A question is not a go-ahead.** "Could you restore X now?" asks for the plan. Reply with the exact commands and their user-visible impact, then wait.
- **Name the downtime.** Core's API runs as a single container. Restarting it takes Core down until Nest is serving again, about a minute. Say so before you ask.
- **A yes covers only the steps you listed.** If something new comes up along the way, ask again.

### When the environment is broken, stop and ask

If Docker won't start, ports are occupied, containers won't come up, or anything infrastructure-related is failing: **describe what you see and ask for instructions.** Do not attempt to diagnose or fix environment issues autonomously. Every escalating "fix" risks making things worse.

### General rule

If an action is irreversible and isn't writing/editing source code, **ask first**.

---

## Code Quality Enforcement

The following rules are enforced by ESLint, pre-commit hooks, and CI. Violations block commits and PRs.

- **Strict TypeScript** — Backend uses `strict: true` (no implicit any, strict null checks, strict bind/call/apply). Frontend uses strict null checks.
- **`no-explicit-any: error`** — Both backend and frontend. Use `unknown` or specific types. If `any` is truly unavoidable (e.g., TypeORM pgvector), add a targeted `eslint-disable` comment with a justification.
- **sonarjs** — Both packages use `eslint-plugin-sonarjs` (recommended config). Cognitive complexity threshold: 15.
- **Complexity thresholds** — Enforced via ESLint (AST-accurate): cyclomatic complexity (`complexity`) ≤ 10 and function length (`max-lines-per-function`) ≤ 50 lines block on changed files, both in the pre-commit hook (the staged ESLint run uses `--max-warnings=0`) and in CI (the complexity step of the `Static Checks` workflow runs `ayunis-core-backend/eslint.complexity.config.ts` on the PR's changed backend, package and app files). The rules also live at `warn` in `eslint.config.ts` so the repo-wide backlog stays visible without failing CI lint. `max-params` ≤ 5 is `warn`-only and not gated (NestJS DI constructors legitimately need >5 injected deps). If a function exceeds the gated limits, split it into smaller units before committing. Keep the exclusion sets in `eslint.config.ts` and `eslint.complexity.config.ts` in sync.

  Package lint only warns about these limits, so run the gate itself together with lint, before E2E and the full suites. A split forced by the commit hook means repeating those runs. From the repo root, on uncommitted changes:

  ```bash
  (git diff --name-only --diff-filter=d HEAD; git ls-files --others --exclude-standard) \
    | grep -E '^(ayunis-core-backend|packages|apps)/.*\.(ts|tsx)$' | tr '\n' '\0' \
    | xargs -0 ayunis-core-backend/node_modules/.bin/eslint --no-config-lookup \
        --config ayunis-core-backend/eslint.complexity.config.ts --no-warn-ignored
  ```

  Leave `ayunis-core-frontend` files out. Neither the hook nor CI runs this gate on them, so don't split a frontend component because this config reports it.
- **File size limit** — 500 lines per file (excluding tests, migrations, records, generated code). Enforced by `scripts/check-file-size.sh` in pre-commit.
- **No `console.*`** — Use NestJS `Logger` on the backend. `console.warn` and `console.error` are allowed in specific infrastructure code.
- **Circular dependency detection** — `madge` runs in pre-commit and CI.

---

## Development Skills

Load the implementation skills for the files and surfaces being changed. Load `backend-testing` or `frontend-testing` before writing, changing, or deleting tests on that surface, or deciding how to verify a change there. Load validation workflow skills such as `e2e`, `pr-media`, or `qa` when required by the classification above, by a credible failure mode, or by the user's explicit request. Surface-specific safety rules remain mandatory; the proportional workflow controls the breadth of otherwise generic validation checklists.

---

## Communication

Investigation reports, PR summaries, and status write-ups are decision tools, not essays. Default to terse and findings-first:

- Lead with the answer or recommendation; the "why" goes underneath, not before.
- One tight line per item. For a batch (several PRs, tickets, or findings), give each a one-line verdict — e.g. *fix now / follow-up ticket / close* — rather than a multi-section prose block per item.
- Skip preamble, restated context, and multi-header scaffolding unless the depth was asked for.

Expand only on request. When the user wants more, they'll say so — then go deep.

### Conceptual questions get short answers in the user's terms

When the user asks how something works or why a change is needed ("why does this touch the runtime?", "what exactly does the backend decide?"), answer that question in a few sentences:

- Start from the user's own model. If they state how they think it works, say whether that's right; if not, name the one point where it differs.
- Describe behavior in plain terms: what happens, in which order, and who decides. Leave out code identifiers, flag names, and terms you made up during the answer. If an identifier can't be avoided, explain it in the same sentence.
- A "why" or yes/no question doesn't get an options list, a scenario table, or a multi-section write-up.

"I still don't get it" means the last answer was too long or framed the wrong way. Make the next one shorter and use the user's framing. Don't add more detail.

### Answered questions are settled

Once the user has answered a scoping or design question, it is decided. Don't put it back on a later "remaining questions" list, and don't re-raise it in a different form. Re-open it only when new evidence changes the trade-off, and name that evidence.

Child agents don't inherit the conversation. When you write the ticket, spec, or plan that children will read, record every decision the user made in conversation under its key decisions, including "don't revisit X". A child that finds nothing about a decided question in the durable source will escalate it again.

### A question gets an answer, not an investigation

When the user asks a question in the middle of a discussion ("what do you mean by X?", "what would the port look like?", "how much volume should we expect?"), the reply answers it. Build the answer from what the conversation and the code you have already read establish. Asking a question doesn't mean "rework the plan" or "go and measure".

- If the answer needs one quick lookup, do that lookup, then answer.
- If a good answer needs real measurement, such as probing external APIs, crawling, downloading samples or running a benchmark, don't start it on your own. Answer with what is known now, say what can't be known without measuring, and offer the measurement. Start it only after the user agrees, and tell them what it will do and roughly how long it will take.
- Don't sleep-poll a background job while the user waits for an answer. Never leave a job that hits a third-party endpoint running after you reply.
