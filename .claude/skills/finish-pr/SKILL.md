---
name: finish-pr
description: "Complete the post-submit PR loop: wait for CI and Cursor Bugbot on the latest pushed revision, triage and fix actionable findings, amend and resubmit, and repeat until clean. MUST be used after creating or updating a PR before declaring implementation work complete."
---

# Finish PR

Treat PR submission as the start of verification, not the end of the task. Keep ownership of the PR until its latest submitted revision is green and Bugbot-clean.

**One push per round.** A round is: wait until CI and Bugbot have both finished on the current head of every submitted PR, triage every CI failure and Bugbot finding across the stack, fix all actionable ones locally, then resubmit once. Do not push after each individual fix or while checks of the current round are still running: every push re-runs full CI on each PR whose head changed (for an amended lower layer, every PR above it), and those jobs queue behind everyone else's in the shared runner pool.

## 1. Resolve the submitted PRs

Load `git-workflow` and follow its push safety rules throughout this workflow.

Identify every PR whose branch was created or updated by the submission. For a stack, include every submitted PR in the stack, not only the current or top PR. Record each PR number, URL, branch, and remote head SHA:

```bash
gh api "repos/{owner}/{repo}/stacks?pull_request=<pr-number>" --jq '.[].pull_requests[].number'   # every PR in the stack, bottom to top
gh pr view <branch-or-number> --json number,url,headRefName,headRefOid
```

Use the remote `headRefOid` as the revision under verification. If the remote head changes while waiting, discard the stale result and restart verification for the new SHA.

### Bugbot only where it is set up

Bugbot is used on the `ayunis-core` product repos. It is **not** used on `ayunis-infra`, and not on any of Daniel's private `devbydaniel/*` repos (`agentqueue-v2`, `taproot`, `homelab`, `agentfiles-private`). In those repos the loop is CI only: skip the `@bugbot run` trigger and the Bugbot steps in §2 and §4; the gate in §5 then needs only green CI on the current head. Never post `@bugbot run` there. A stray trigger comment is a visible mutation that someone has to delete. When you can't tell whether a repo uses Bugbot, look at its recent PRs before you trigger it: a `Cursor Bugbot` check run (`gh pr checks <pr-number>`) or a `cursor[bot]` comment on any of them means it is set up. A clean Bugbot pass leaves only the check run, so don't judge by comments alone. Treat "neither, on any recent PR" as "not set up".

### Trigger Bugbot — it does not run on its own

Cursor Bugbot no longer reviews PRs automatically on open or push. Without a trigger comment, no `Cursor Bugbot` check run appears on the head SHA, and the wait in §2 never ends. After **every** submission (PR creation and every later `gh stack push` or `gh stack submit`), comment on each PR whose head changed:

```bash
gh pr comment <pr-number> --body "@bugbot run"
```

For a stack, comment on every submitted PR in the stack, not only the top. A trigger posted before the latest push does not cover the new head; post it again.

### When not to trigger Bugbot

Bugbot reviews code changes. Don't post `@bugbot run` in these two cases:

- **Docs-only diff.** This covers every PR in `ayunis-core-docs`, and any PR whose diff only touches Markdown/MDX files or code comments. CI is the whole verification.
- **Rebase-only push.** The push only moved an unchanged diff onto a new base, and Bugbot already passed on the previous head. To check, compare the PR's own commits before the push with its own commits after it, each against the base it had at that time:

  ```bash
  git range-diff <old-base-sha>..<old-head-sha> <new-base-sha>..<new-head-sha>
  ```

  The base is the tip of the branch the PR targets. In a stack, that is the PR below it: its head recorded in §1 before the push, and its current head after it. For a PR on `main`, use `git merge-base <old-head-sha> origin/main` and `git merge-base <new-head-sha> origin/main`. Don't use one shared base for both sides: after a stack rebase the lower PR's old commits are no longer reachable from its new head, so they show up as changed commits of this PR.

  Every line must show `=`. Any `!`, `<` or `>` means a commit changed, for example through conflict resolution. In that case the diff is new, so trigger Bugbot as usual.

In both cases, skip the trigger and the Bugbot wait in §2. For a docs-only diff, the Bugbot conditions in §5 don't apply. For a rebase-only push they still apply, to the previous head: its Bugbot pass must have completed and its findings must be triaged. A rebase-only push is the one exception to §3's "results from the previous SHA no longer count": the earlier Bugbot pass stays valid, but CI must still be green on the new head. Say in the report that you skipped Bugbot, and why.

## 2. Wait for CI and Bugbot

Wait for all checks on every submitted PR. For an ordinary PR:

```bash
gh pr checks <pr-number> --watch --interval 30
```

### Keep every wait inside one tool call's time limit

A shell call can be killed before a long wait ends. Orchestrated child agents' bash calls have died at 120 s when no timeout was passed (`Command timed out after 120 seconds`), so a `--watch`, a `sleep 240`, or a polling loop in one call ends with no result and the wait starts over. Either pass the shell tool's timeout explicitly so it covers the whole wait, or poll with single short calls, each well under the limit:

```bash
sleep 90; gh pr checks <pr-number> --json name,bucket,state
```

### Legacy Graphite check — do not use `--watch` while it is pending

The Graphite GitHub app may still post `Graphite / mergeability_check`. It is not a required check and not part of the workflow. On a stacked PR it stays in progress until every downstack PR merges, so `gh pr checks --watch` waits for it forever even after all real verification has passed.

If that exact check is pending on the recorded head SHA, do not run `--watch` for that PR. Poll the JSON state instead and evaluate every check except that one:

```bash
gh pr checks <pr-number> --json name,bucket,state,link
```

Continue while any other check is pending; handle any other failure or cancellation normally. Record the pending Graphite check in the verification report.

If no checks are visible immediately after submission, wait 30 seconds and query again. Do not interpret absent checks as success. If CI checks appear but `Cursor Bugbot` doesn't, first confirm you posted `@bugbot run` after the latest push (§1).

### Zero runs created — check for a merge conflict, then the platform

If **no workflow runs exist at all** for the new head SHA after a couple of minutes, check these two causes in order, before diagnosing workflow triggers or branch filters, or re-pushing.

**1. A merge conflict anywhere in the stack.** GitHub does not run `pull_request` workflows on a PR with a merge conflict. In a stack, a conflict between the bottom PR and `main` is enough: the PRs above it stay at `mergeable: UNKNOWN` and get no runs either. Check every PR in the stack, bottom first:

```bash
gh pr view <pr-number> --json number,mergeable,mergeStateStatus
```

`UNKNOWN` is not a clear result. GitHub computes mergeability in the background and reports `UNKNOWN` until it is done. Query again after 30 seconds, and treat a PR as conflict-free only once it reports `MERGEABLE`. A PR that stays `UNKNOWN` while a PR below it is `CONFLICTING` is waiting on that conflict.

If any PR shows `CONFLICTING` / `DIRTY`, that conflict is the cause. Waiting, polling, or closing and reopening the PR won't start CI; only resolving the conflict does. Rebase the stack onto `main` per `git-workflow`, push, and restart this loop. If your brief rules out rebasing (for example, an orchestrator owns the stack), report blocked with the conflicting PR and its `mergeStateStatus` instead.

**2. The platform.** With no conflict, the cause is far more often platform-side than repo-side:

```bash
curl -s https://www.githubstatus.com/api/v2/summary.json \
  | jq '.components[] | select(.name == "Actions") | {name, status}'
gh run list --limit 10   # repo-wide: are other branches stuck too?
```

If Actions reports `degraded_performance` or `major_outage`, stop diagnosing the PR — go to the outage rule below. Runs that GitHub never created during an incident do not appear later on their own; they need a re-trigger *after* recovery.

## 2b. External platform outage — report blocked, do not camp on it

A confirmed platform incident is an **external condition**, which §5 already classifies as blocked. Blocked means hand back, not poll harder.

- **Do not** sit in escalating in-session sleep loops, background watchers, or self-scheduled wake-ups waiting for a provider to recover. Sessions have burned 2–6 hours this way, across multiple PRs on the same day, while the answer was always "GitHub is down."
- **Within ~1 hour** of confirming the incident, report the PR as blocked with the incident status and the exact SHA awaiting verification, and stop. Let the user decide whether to wait.
- **Never push a no-op or empty commit** to force a `synchronize` event. It pollutes the branch history with meaningless SHAs and discards any Bugbot pass already earned on the real head.
- **After recovery**, re-trigger with a same-SHA method so existing check results stay valid:

  ```bash
  gh pr close <pr-number> && gh pr reopen <pr-number>   # same SHA, re-fires triggers
  ```

  Do this **once**, and say in the report that you did it — closing and reopening is a visible mutation of PR state, not a silent recovery step. If it does not produce runs, report blocked rather than repeating it.

The same applies to any external provider the loop depends on (Bugbot, the registry, Linear). Verify the incident is real before invoking this rule — a single failed check is not an outage.

After the watch completes, inspect the final state explicitly:

```bash
gh pr checks <pr-number> --json name,bucket,state,link
```

Treat `pending`, `fail`, and `cancel` buckets as unfinished.

Where the browser suite runs in the merge queue (ayunis-core), a pull request's `Browser e2e` check passes without running the suite unless PR media scenes exist. A green `Browser e2e` on the PR is not e2e evidence; dispatch the suite when the change needs it (see the `e2e` skill). A PR ejected from the merge queue for a failing check is a CI failure of that PR: fix it per §3. Backend and frontend tests, lint and builds skip on a PR that has another open PR stacked on it (`Stack scope` job); the top PR of the stack runs them for the whole stack's code, and the merge queue runs them for every PR, so those skips are intentional. A skipped check is acceptable only when the workflow intentionally skipped it; mention that in the final report.

Do not trust Cursor Bugbot's check conclusion by itself. A successful Bugbot check can still leave review comments.

## 3. Address CI failures

For each failing or cancelled check:

1. Read the check details, annotations, and failed GitHub Actions logs. Use `gh run view <run-id> --log-failed` for Actions failures.
2. Classify the failure before changing code:
   - **PR-caused and actionable**: fix it in the existing PR.
   - **Flaky or cancelled**: rerun only the failed jobs once (`gh run rerun <run-id> --failed`, never a push), then wait for the rerun.
   - **Infrastructure failure or demonstrably failing on the base revision**: gather evidence and report the PR as blocked; do not broaden the PR silently.
3. Reproduce the failure locally with the command CI ran (the failing test file, lint, type-check, or build), and confirm it passes locally after the fix. Never push to find out whether a fix works.
4. Amend, but resubmit only once all findings of the round (§4 included) are fixed.

After any resubmission, refresh every affected PR's remote head SHA and restart the full CI and Bugbot loop. Results from the previous SHA no longer count.

### CI experiments go on a throwaway branch, never the PR branch

Some evidence needs CI to run code that must not ship: diagnostic logging to catch a CI-only failure, or a deliberately failing test that proves a required check goes red. Keep that code off the real PR branch. Pushing it there and amending it out later costs an extra CI round. It also leaves a diagnostic head that reviewers and Bugbot may see, and the clean run on the real change no longer counts as the final verification.

Instead, run the probe in parallel with the real PR's CI:

```bash
git switch -c probe/<ticket>-<what> <real-pr-head-sha>
# add the probe commit
git push origin probe/<ticket>-<what>      # plain git push; never add it to a stack
git switch <real-pr-branch>                # back to the real branch
gh pr create --draft --base <real-pr-base-branch> --head probe/<ticket>-<what> \
  --title "DO NOT MERGE: <ticket> <what> probe" --body "Throwaway CI probe for #<real-pr>."
# wait for the run, record its URL as evidence in the real PR's description or report
gh pr close <probe-pr> --delete-branch
```

The real PR branch only ever carries the real change. If a diagnostic already landed on it, amend it out (`git commit --amend` on the PR branch, then push per `git-workflow`) and re-run this loop on the clean head. Leave the PR in draft until that head passes §5, which then marks it ready.

## 4. Address Bugbot findings

Load `bugbot-triage` and use its paginated comment fetching, full-stack scan, root-cause tracing, and verdicts. Do not recreate a shallower Bugbot review here.

The implementation request that produced the PR authorizes fixes for actionable CI and Bugbot findings that stay within the PR's scope:

- **Valid and simple**: implement the direct root-cause fix.
- **Valid but symptom**: implement the structural fix recommended by the triage, unless that would materially expand the requested scope; if it would, stop and explain the decision needed.
- **Valid but theoretical**: no code change. Reply with the evidence that rules the failure path out and resolve the thread if permitted.
- **Invalid**: record the evidence, reply when useful, and resolve the thread if permitted.

For valid findings, amend the existing PR rather than creating a separate fix PR. Resolve addressed threads when permitted. Once every CI failure and Bugbot finding of the round is fixed, resubmit once per `git-workflow` and restart verification on the new head SHA.

## 5. Completion gate

Do not mark the PRs ready or declare the task complete until all of these are true for every submitted PR:

- The recorded remote head SHA is still the PR's current head.
- Every CI check has completed successfully or was intentionally skipped with a documented reason; a pending legacy `Graphite / mergeability_check` as described in §2 is also acceptable and must be documented.
- Cursor Bugbot completed on the current head, or on the previous head for a rebase-only push. This and the next condition apply only where Bugbot runs on the PR: not in repos without Bugbot, and not for docs-only diffs (§1).
- All Bugbot comments across the submitted stack were triaged and no actionable finding remains.
- The local worktree is clean and the submitted branches contain every fix.

### Mark the PRs ready, because that is part of done

`git-workflow` opens PRs as drafts. Once the gate above holds for the whole stack, take every submitted PR out of draft. The task is done only when every submitted PR is ready for review. Don't ask first:

```bash
gh pr ready <pr-number>                               # each submitted PR still in draft, bottom to top
gh pr view <pr-number> --json isDraft --jq .isDraft   # must print false
```

If the user asked you to create a PR or to "finish" one, they have already authorized this. Asking "should I mark it ready?" or reporting "the PRs are still drafts" gives back to the user a step they asked you to do. Leave a PR in draft only when the user asked for a draft or the loop ended **blocked**. Marking a PR ready doesn't merge it, and it doesn't change the head SHA. Merging stays the user's call (`git-workflow`).

A polling timeout is not success. Report **blocked**, never **done**, when authentication, infrastructure, or another external condition prevents verification.

"Keep waiting" applies to checks that are *running* — queued jobs, a slow test suite, a Bugbot pass in flight. It does **not** license open-ended polling when nothing is running because the platform is down: that is the blocked case, and §2b governs it. If you have polled the same unchanged external condition more than a few times, you are no longer verifying — report and hand back.

If the same CI failure or Bugbot finding survives three fix attempts, stop and escalate with the attempts and evidence. New findings on successive revisions are progress and restart the count for those findings.

## Report

Report the PR URLs, that they are ready for review, and concise evidence for CI and Bugbot status. Mention fixes made during the loop. If blocked, name the exact unfinished check or finding and the evidence that prevents further progress.
