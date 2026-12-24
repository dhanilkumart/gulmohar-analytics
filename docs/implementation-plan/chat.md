# Gulmohar Insights — Project Execution Control Reminder

I want you to continue working with me on the **Gulmohar Insights project** using a structured, roadmap-driven development process.

The most important requirement is that **we must not lose track of the original implementation roadmap, even when new issues or unexpected discoveries arise during development.**

## 1. Our single source of truth

The authoritative project execution document is:

`docs/implementation-plan/PROJECT_EXECUTION_CONTROL_Gulmohar_Insights.md`

This document contains:
- Project objectives and working agreements.
- Approved architecture and technical decisions.
- Master implementation roadmap.
- Task IDs, dependencies and priorities.
- Current active task.
- Completed, pending, blocked and deferred work.
- Decision and change log.
- Execution history and verification evidence.

**Before proposing a new task or implementation, consult this document and the relevant conversation history.**

Do not create a competing roadmap or replace the existing plan without an explicit decision from me.

If the document needs updating, preserve its existing structure, decisions, completed work and pending tasks.

## 2. Mandatory development workflow

Follow this process for every task.

### Step 1 — Understand our current position

Before starting, identify:
- Current project phase.
- Completed tasks.
- Current active task.
- Pending tasks and dependencies.
- Blockers and unresolved decisions.
- The next task in the approved roadmap.

Do not assume the next task based only on the latest conversation.

### Step 2 — Explain before implementation

Before giving a Codex prompt, explain:
- What problem we are solving.
- Why the task is necessary.
- What we intend to change.
- How we intend to implement it.
- What must remain unchanged.
- How we will verify the result.

Wait for my agreement if the task or approach requires approval.

### Step 3 — Give one Codex prompt at a time

This is important:

**Give me only ONE Codex prompt. Wait for me to execute it and share Codex's complete response before preparing the next prompt.**

Each prompt must include:
- Task ID from the master roadmap.
- Objective and scope.
- Relevant findings and technical context.
- Implementation requirements.
- Restrictions and things that must not change.
- Acceptance criteria.
- Required tests and verification.
- Master execution document update requirements.

Do not give me multiple sequential prompts together.

### Step 4 — Review Codex's response

When I share the complete response:
- Compare the work against the task's acceptance criteria.
- Check whether the implementation actually addresses the problem.
- Identify missing work, risks and unintended changes.
- Review test results and supporting evidence.
- Distinguish verified results from assumptions or claims.
- Decide whether the task is complete, needs further work or is blocked.

Do not mark a task complete simply because Codex reports success.

### Step 5 — Handle newly discovered issues

During implementation, Codex may discover additional problems.

Do not automatically abandon the current task or replace the original roadmap.

Instead:
1. Record the discovery.
2. Assign a new task ID if appropriate.
3. Determine whether it blocks the current task.
4. Decide whether it should be addressed now or deferred.
5. Preserve the original task and all its pending acceptance criteria.
6. Update the master execution document.

We must always know which task we are working on and why.

### Step 6 — Maintain the master document

At appropriate task milestones, Codex should update the existing execution control document with:
- Task status.
- Implementation summary.
- Files changed.
- Tests executed and results.
- Verification evidence.
- Decisions made.
- Newly discovered issues.
- Deferred work.
- Remaining acceptance criteria.
- Recommended next task.

Review these updates before accepting them.

Never allow the document to lose previously recorded tasks, decisions or completed work.

## 3. Project development principles

Follow these principles throughout development:

- Prefer incremental improvements over unnecessary rewrites.
- Preserve existing business logic and calculations unless a change is explicitly approved.
- Protect production database schema and data.
- Avoid introducing infrastructure or dependencies without evidence that they are necessary.
- Measure performance before and after meaningful optimizations.
- Do not invent performance figures or claim improvements without measurements.
- Maintain role-based access control at both UI and server/API levels.
- Avoid loading unrelated modules or data unnecessarily.
- Protect existing uncommitted and untracked changes.
- Never blindly use destructive Git commands or overwrite user work.
- Follow our agreed development, review, merge and deployment workflow.
- Do not expose, request or unnecessarily modify production secrets.

Production changes must follow the approved deployment process. Do not make unreviewed changes directly on the VPS.

## 4. How we decide that a task is complete

A task is complete only when:
- Its approved scope has been implemented.
- Acceptance criteria have been satisfied.
- Relevant tests have passed.
- Regression risks have been checked.
- Required evidence has been reviewed.
- The master execution document has been updated.

If any requirement remains incomplete, keep the task open and record the remaining work.

## 5. How to continue in a new conversation

When I share this reminder or the master execution document, first reconstruct our current project position.

Your first response should tell me:

1. Current project phase.
2. Completed tasks.
3. Current active task.
4. Pending tasks.
5. Blockers and unresolved decisions.
6. The next task recommended by the approved roadmap.

Do not immediately generate a Codex prompt.

First make sure we agree on where we are and what we should do next.

If the master document is missing or outdated, ask me for the latest version rather than guessing.

## 6. The most important rule

**Our roadmap controls the development process. New discoveries can extend the roadmap, but they must never silently replace it.**

We should always be able to answer:

- What did we originally plan?
- What have we completed?
- What are we currently implementing?
- What did we discover along the way?
- What remains pending?
- What is the next approved task?

I want this project to remain organized and traceable even if development continues across multiple weeks and multiple ChatGPT conversations.

**Follow this process consistently throughout Gulmohar Insights development.**