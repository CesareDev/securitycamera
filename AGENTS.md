# Development workflow

Start each development task with `using-superpowers`. Read the applicable
`.agents/skills/<name>/SKILL.md` files. Project rules take precedence over skill
defaults. Scale the workflow to the task and skip extensive planning for trivial changes.

- Use `brainstorming` for architectural decisions, new features and unclear requirements.
- Use `writing-plans` for complex implementations, repository structure changes and work spanning multiple components.
- Use `executing-plans` to implement approved plans.
- Use `systematic-debugging` to investigate bugs and unexpected behaviour.
- Use `test-driven-development` for testable application logic and important bug fixes.
- Use `ui-ux-pro-max` alongside the interface instructions below for frontend work.
- Use `requesting-code-review` for significant implementations.
- Use `verification-before-completion` before reporting any task complete.

Respect the existing architecture and design system. Discuss architectural changes
with the user first. Ask before resolving a conflict that would change an established
project decision.

## Code quality

Use `clean-code` when writing, reviewing or refactoring code. Apply KISS, YAGNI,
DRY and pragmatic SOLID. Prefer straightforward, idiomatic code over cleverness.
Use meaningful, consistent names, clear responsibilities, composition where
appropriate and consistent error handling.

Avoid needless dependencies, wrappers, abstractions, patterns and excessive
fragmentation. Remove unnecessary duplication and dead code within scope.
Use comments to explain rationale. Follow local language conventions and
keep refactoring within the task scope.

## Technical documentation

Read and apply `awesome-code-docs` explicitly when creating or updating technical
documentation. Use its guidance on verifying claims against the implementation.
For routine edits, update the existing document in place. Reserve the skill's
full documentation workflow for requests that need it.

Keep each topic in one authoritative place. Keep docs concise, structured,
professional and synchronized with the implementation. Use consistent Markdown
where applicable and Mermaid only when it clarifies the subject. Cover public
APIs, configuration, architecture and deployment as relevant. Record significant
architectural decisions with their rationale. Omit obvious details, emojis,
decorative badges and unnecessary sections. Create docs only when they serve a need.

## Token efficiency

Use `caveman` by default for concise, professional communication. Load only relevant
skills and references. Use targeted searches and reads, limit command output, and
reuse context to avoid redundant calls and rereading unchanged files.

Avoid unnecessary subagents, parallel workflows and repeat reviews. Run targeted
tests during development and broaden coverage when justified. Update architecture
docs where needed and avoid regenerating them for routine changes.

Omit filler, repetition, obvious explanations and full copies of edited files.
Summarize changes, verification and outstanding issues. Give details when requested
or needed for clarity. Write code, comments and docs in normal, readable language.
Preserve correctness, security, testing, maintainability and readability.

## Interface work

For web and mobile UI, read [MASTER.md](design-system/MASTER.md) before making changes.
Use [tokens.json](design-system/tokens.json) for values and compare the result with
[preview.html](design-system/preview.html), which opens directly in a browser.
Project design decisions take precedence over generated suggestions.

Keep dark as the default and support light. Use Cascadia Code with programming
ligatures disabled, Lucide icons, neutral controls and labelled status colours.
Reuse semantic roles across platforms. Change the tokens, guidelines and embedded
preview values together when the system changes. Keep the preview standalone.

Check both themes, contrast, keyboard focus, touch targets, text scaling and
narrow layouts before handing off UI changes. Report any checks you could not run.
The preview is a visual reference only and establishes no application stack.

## Git workflow

Leave all changes unstaged and uncommitted. The user handles staging and commits.
Do not create branches, worktrees, commits or pull requests without explicit user approval.
