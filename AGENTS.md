# Project: Smart Roster Management System

## What we are building
A browser-based tool that lets an operations manager plan, generate, validate, and manage MONTHLY ROSTERS for 30+ employees across multiple brands, processes, and pods. It is not just a calendar. It solves a scheduling problem: every brand process must have the required coverage on every day it operates, while respecting weekly offs, public holidays, leaves, and comp-offs.

## The business situation
- A company runs support and operations for D2C brands. Processes include Customer Support (CS), Abandoned Cart Conversions (ACC), Retention, and Non-Delivery Reports (NDR).
- About 80% of brands are handled by ONE employee covering all of that brand's processes. The rest have 2-3 employees, usually on different processes, sometimes sharing one.
- Some processes run 365 days (Sundays and holidays included), some run every day except public holidays, some are closed on Sundays and holidays.
- Employees belong to pods, each led by a pod lead.
- A brand's OPERATING CALENDAR (when work must be done) is separate from an EMPLOYEE'S SCHEDULE (when that person works or is off).

## Stack
Next.js (App Router) + TypeScript, Prisma ORM, PostgreSQL, Tailwind CSS, shadcn/ui, Zod, Vitest. Deploy on Vercel.

## Architecture rules
1. Scheduling logic lives in /src/lib/scheduler and /src/lib/validator as PURE functions (inputs in, results out, no database calls, no side effects).
2. API routes and server actions stay thin: load data, call pure functions, save results.
3. No business rule may be hard-coded. Calendar types, minimum staff, weekly offs per week, max consecutive working days, and similar values must come from the database or a settings object.
4. HARD constraints (client coverage) always beat SOFT constraints (employee preferences).
5. NEVER silently produce an invalid roster. Every gap becomes an issue with a plain-English explanation.
6. Dates are date-only values (no time of day), in one time zone, to avoid off-by-one errors.
7. Every pure function has Vitest tests.

## Domain vocabulary
- calendarType: ALL_365 | ALL_EXCEPT_HOLIDAYS | OFF_SUN_AND_HOLIDAYS | CUSTOM
- Roster entry status: WORKING | WEEKLY_OFF | HOLIDAY | LEAVE | COMP_OFF
- Issue: { severity: HARD | SOFT, type, processId, brandId, date, employeeIds, message, suggestions[] }
- Issue types: NO_COVERAGE, UNDER_STAFFED, LEAVE_VS_COVERAGE, DOUBLE_BOOKED, MAX_CONSECUTIVE_DAYS, NO_WEEKLY_OFF, PREFERENCE_VIOLATED

## Working style
- Show a plan before large changes.
- After each task, summarize what changed and why in simple language.
- Keep files small and names clear.
- Do not run destructive commands (dropping data, force pushes) without asking.
- Never print or commit secrets.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
