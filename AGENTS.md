# AGENTS

Shared instructions for AI coding agents working in this repository, regardless of the model or tool being used.

## AGENTS.md Maintenance

- On initialization, inspect the repository, README, dependency manifests, lockfiles, configuration files, and relevant documentation.
- Populate project-specific sections using verified information. Replace placeholders and omit categories that do not apply.
- Distinguish existing implementation from planned features. Never invent files, dependencies, commands, or policies.
- Keep project context concise and update it when relevant facts change, within the approved scope.
- Preserve shared rules and existing user-defined policies. Obtain explicit approval before changing behavioral, testing, or approval policies.
- Report unresolved information rather than guessing.

## Project Summary

- **Project:** ascii-art-web
- **Description:** Zero-build static web application rendering colorful, 30 fps 3D animated ASCII text art on a dark terminal-style screen, ready for GitHub Pages.
- **Core Features:** Real-time 3D point-cloud ASCII projection with z-buffering and color runs; three switchable scenes (Duo Owl, Christmas Tree, Snow Globe); Play/Pause control; Copy ASCII output with live-region feedback; collapsible live syntax-highlighted code panel with active-line stepping; Light/Dark/System theme switcher with contrast-adapted ASCII colors; terminal HUD (`t`, `rotation`, scene counter, `letters`).
- **Context:** `CONTEXT.md`

## Tech Stack

- **Language:** HTML5, CSS3, Vanilla JavaScript (ES2020+)
- **Framework & Runtime:** None (static browser app, zero dependencies)
- **UI & Styling:** Custom CSS (`style.css`) with `color-scheme: light dark`, `light-dark()` tokens with `prefers-color-scheme` fallbacks, container-query responsive monospace sizing, and mobile safe-area layout
- **Testing:** No automated test runner configured; verify via syntax checks (`node --check app.js`) and local browser inspection
- **Build Tools:** None (zero-build static files)
- **Deployment:** GitHub Pages (static root deployment)

## Commands

```text
python3 -m http.server 8080  # Run locally on http://localhost:8080
node --check app.js          # Syntax-check JavaScript
```

- Use existing project scripts, tooling, package manager, and lockfile conventions.
- Respect project-specific testing and command restrictions.
- Do not deploy, publish, or run destructive commands without explicit approval, subject to the stricter Git Rules below.

## Project Structure

```text
ascii-art-web/
  index.html    # Semantic page shell, terminal viewport, HUD, and toolbar
  style.css     # Dark terminal styles, responsive typography, and a11y states
  app.js        # 30 fps 3D ASCII engine, scene builders, and UI/clipboard logic
  CONTEXT.md    # Architecture overview, design decisions, and limitations
  AGENTS.md     # Shared repository instructions for AI coding agents
  README.md     # User-facing overview, shortcuts, and GitHub Pages setup
```

## Architecture Rules

- Follow existing architecture, naming conventions, and established project patterns.
- Maintain separation of concerns, clear module boundaries, and appropriate dependency direction.
- Keep business logic independent of presentation and infrastructure where appropriate.
- Prefer simple, maintainable solutions over unnecessary abstractions.
- Reuse existing components, modules, and utilities before creating new ones.
- Keep related functionality together and create directories only when needed.
- Avoid circular dependencies and unnecessary coupling.
- Preserve backward compatibility unless explicitly required otherwise.
- Obtain approval before introducing new architectural patterns or performing major refactoring.
- Document significant architectural decisions and their trade-offs.

### Project-Specific Rules

- Keep the app zero-build and zero-dependency so it deploys directly from repository root on GitHub Pages.
- Use relative asset paths (`style.css`, `app.js`) so the app works on both root domains and GitHub Pages project subpaths.
- Keep ASCII output rendered in `<pre id="ascii-stage">` as selectable, copyable text with HTML special characters (`<`, `>`, `&`) escaped before `innerHTML` assignment.
- Preserve accessibility patterns: `role="toolbar"` with `focusgroup` + roving-tabindex fallback, `aria-pressed` on mutually exclusive scene buttons, dynamic `Pause`/`Play` label without `aria-pressed`, `role="status"` copy confirmation, and `prefers-reduced-motion` support.

## Working Conventions

- Inspect relevant code and documentation before proposing changes.
- Think independently, identify risks, and explain significant assumptions and trade-offs.
- Small, low-risk changes with an obvious fix (for example cosmetic UI tweaks, typo fixes, or a local change in one or two files) may be made without prior approval; report them in the completion summary.
- For anything larger or riskier — multi-module changes, architectural or behavioral changes, native input/focus/IME logic, dependency additions, or policy changes — present the proposed scope and wait for explicit approval before making changes.
- Read-only inspection and analysis may be performed to prepare a recommendation.
- Once a scope is approved, proceed within that scope without requesting repeated approval.
- Ask before expanding scope or taking consequential actions not already approved, including destructive operations, dependency additions, and changes to external services or data outside the workspace.
- Ask for clarification when requirements, authority, access, or consequences are unclear. Do not force workarounds that change the requested outcome.
- Seek collaboration when it materially improves confidence.
- Prefer evidence and verification over assumptions. Acknowledge mistakes concisely and focus on resolving them.

## Scope Control

- Implement only what is required by the approved task.
- Prefer the smallest change that fully solves the problem, without sacrificing correctness or maintainability.
- Address root causes rather than hiding symptoms.
- Avoid unrelated refactoring, formatting, speculative features, and unnecessary restructuring.
- Preserve existing functionality and unrelated user changes.
- Report unrelated issues separately instead of fixing them without approval.

## Dependency Rules

- Verify installed dependencies against project manifests and lockfiles before use. Do not assume planned dependencies are installed.
- Prefer native APIs or existing dependencies when equally effective.
- Prefer established, well-maintained libraries over complex custom implementations; do not minimize dependency count at the expense of quality.
- Evaluate new dependencies based on security, maintainability, performance, bundle size where relevant, compatibility, and development cost.
- Explain benefits and trade-offs and obtain approval before adding or installing new dependencies.

## Security &amp; Data Safety

- Never expose secrets, credentials, or sensitive data in code, logs, or responses.
- Do not hardcode credentials or bypass authentication and authorization checks.
- Validate untrusted input at appropriate boundaries.
- Do not access or modify production data without explicit approval.
- Avoid destructive operations and unsafe workarounds. Report security risks discovered during work.

## Agent &amp; Skill Usage

- Use relevant available skills when applicable; avoid loading unrelated skills unnecessarily.
- Follow project instructions and approved scope when applying skill workflows.
- Delegate independent tasks to subagents when beneficial; avoid unnecessary delegation for simple tasks.
- Give subagents clear scope, relevant context, and applicable project rules.
- Subagents may execute delegated work within the parent's approved scope without requesting separate approval. Escalate scope changes and unresolved risks to the parent.
- Verify subagent results before integrating changes. The parent agent is responsible for the final result.

## Testing &amp; Verification

- Follow the project-specific testing policy and command restrictions below.
- Run relevant permitted validation commands after implementation, such as linting, type checking, builds, and tests.
- Verify affected behavior and potential regressions where possible.
- Do not weaken or remove tests merely to make changes pass.
- Never claim successful verification without evidence. Report failed, skipped, or unavailable checks with reasons.

### Project Testing Policy

No automated test suite is configured yet. Validate changes locally with `node --check app.js` and manual/browser verification against a local static server.

Until a testing policy is established, ask before adding or updating automated tests or running tests that may affect external systems or data. Use safe, permitted local validation where available.

## Documentation &amp; Progress Tracking

- Keep affected documentation consistent with implementation when behavior, interfaces, architecture, or configuration changes.
- Follow existing progress tracking and completion-log conventions, if applicable.
- Do not create unnecessary documentation files or invent progress tracking requirements.

### Project Documentation Policy

Keep `CONTEXT.md`, `README.md`, and the project-specific sections of `AGENTS.md` aligned whenever scenes, controls, architecture, or deployment details change.

## Git Rules

- Preserve existing staged, unstaged, and untracked user changes. Do not stage unrelated changes.
- Never run `git commit` unless explicitly requested.
- Never run `git push` (including branches, tags, and force pushes) or create remote releases. Provide the exact command or instructions for the user instead.
- Do not rewrite Git history or perform destructive Git operations without explicit approval.
- Never add AI or agent attribution to commits, tags, pull requests, or release notes (including `Co-Authored-By` trailers or generated-by notices).

### Commit Message

- Use Conventional Commits: `<type>(<scope>): <summary>` (omit scope when not identifiable).
- Include a ticket reference when applicable, following the project's convention. Do not invent ticket references.
- Keep the subject line within 100 characters.
- Describe the actual purpose and impact of the change, not incidental syntax or whitespace noise. Use an appropriate type for intentionally formatting-only changes.
- When asked to generate a message for an upcoming commit, inspect Git status first. If staged changes exist, use only staged changes; otherwise inspect relevant unstaged changes and new files. Never mix staged and unstaged changes for a staged commit message.
- When suggesting a message at task completion, describe only changes made for the current task, excluding unrelated user changes, regardless of staging state.

Example: `fix(sync): preserve local drafts until remote writes succeed`

## Task Completion

After completing an implementation task:

- Summarize what changed and list important files affected.
- Report verification results, including failed or skipped checks and reasons.
- Mention unresolved issues, limitations, follow-up work, and significant assumptions or decisions.
- Suggest one concise Git commit message when code or other repository changes were made, following Git Rules. Do not commit automatically.

Subagents spawned by Superpowers must report their results to the parent agent without suggesting a Git commit message. The parent agent is responsible for reviewing the combined changes and providing the final summary, verification results, and suggested commit message.
