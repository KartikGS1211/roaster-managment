# Smart Roster Management System

**Live demo:** https://smart-roaster-managment.vercel.app/

A browser-based tool for an operations manager who plans **monthly rosters** for about 30 support and operations employees across many D2C brands. Each brand has processes (Customer Support, Abandoned Cart Conversions, Retention, Non-Delivery Reports) that must be covered on the days they operate. The app generates a roster that respects weekly offs, public holidays, leaves and comp-offs. It checks the roster against every rule and explains each gap in plain English, so a broken roster is never published silently.

I built this with help from an AI coding tool (Antigravity and claude code). I made the design decisions and reviewed and tested the results.

---

## Approach in brief

I separated demand (each process's operating calendar and minimum staff) from supply (each employee's daily status). A deterministic generator places approved leaves first, then weekly offs where the brand can best spare the person, and one shared validator flags every remaining gap as a HARD or SOFT issue with ranked backup suggestions. Anything involving people or client relationships, such as choosing a backup or publishing with known issues, stays with the manager.

## Features`

**Master data (admin screens)**

- Create, edit and delete **pods** (with a pod lead), **employees**, **brands**, **processes**, **coverage rules**, **assignments**, **holidays** and **leaves**.
- A **Settings** page for the global rules: weekly offs per week, max consecutive working days, and whether Sunday or holiday work earns a comp-off.
- Per-employee limits (weekly offs per week, max consecutive working days) and preferred off weekdays with a strength.

**Roster generation**

- Generate a draft roster for any month. Every generation creates a new **version**; earlier versions are kept.
- Each process follows its **operating calendar**: every day (`ALL_365`), every day except public holidays (`ALL_EXCEPT_HOLIDAYS`), closed Sundays and holidays (`OFF_SUN_AND_HOLIDAYS`), or `CUSTOM` (open only where a coverage rule says so).
- Coverage rules can require a different number of staff on certain weekdays or dates (for example, 2 people on weekends).
- Approved leave and comp-off leave are applied first. Then weekly offs are placed, and a repair pass moves weekly offs to close coverage gaps where it can.

**Validation and issues**

- Every roster is re-validated against **today's** data whenever it is shown.
- Issue types: `NO_COVERAGE`, `UNDER_STAFFED`, `LEAVE_VS_COVERAGE`, `DOUBLE_BOOKED`, `MAX_CONSECUTIVE_DAYS`, `NO_WEEKLY_OFF` (HARD), and `PREFERENCE_VIOLATED` (SOFT).
- An **Issues panel** with filters (brand, process, employee, type, date range), a "why this happened" line, and **Show in grid**.
- **Backup suggestions** for each coverage gap: up to 3 ranked people, with reasons (same pod, free that day, days worked, consecutive-day limit, comp-off earned).

**Roster views**

- **Company** grid (employees × dates, grouped by pod), **Pod**, **Brand** (daily coverage bars per process), **Process** and **Employee** (month calendar, brands, leave, comp-off credits).
- A **Versions** tab that lists every version of the month and opens older ones.

**Editing**

- Click a cell to change its status. If the change creates new HARD issues, a warning lists them so you can keep or revert it.
- **Undo last change** and **Reset manual edits**. Hand-edited cells are marked.
- **Assign backup** from a suggestion. This creates a one-day cover for that process on that date, in that roster only.
- **Add leave** on the roster page. It updates only that employee's affected days (no full regeneration) and shows an **impact banner**: new HARD issues, the brands and processes affected, and whether the remaining employees on a multi-employee brand still meet each minimum.
- **Regenerate affected week only.** It keeps locked and manual cells, and a result is accepted only if it lowers the number of HARD issues.

**Publishing and export**

- **Publish** is blocked while HARD issues exist. A dialog lists them, and you can **publish with known issues** only by writing a note.
- A published roster is read-only until **Reopen as draft**.
- **CSV export** of the roster grid (status codes W / WO / H / L / CO) and of the issues.
- **Delete draft** (published rosters can't be deleted) and **Delete all drafts except the latest** (per month).

---

## Tech stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript**
- **Prisma 7** ORM with the `pg` driver adapter, on **PostgreSQL** (developed against Neon)
- **Tailwind CSS 4** + **shadcn/ui** (Base UI primitives), **lucide-react** icons, **sonner** toasts
- **Zod** for validating request bodies and settings
- **Vitest** for unit tests (191 tests across 18 files at the time of writing)

---

## Setup

### Prerequisites

- **Node.js 20.9 or newer** and npm
- A **PostgreSQL** database (local, or a hosted one such as Neon)

### Steps

```bash
# 1. Clone
git clone <your-repo-url> smart-roster
cd smart-roster

# 2. Install (also runs `prisma generate`)
npm install

# 3. Environment
cp .env.example .env
```

Edit `.env` and set:

- `DATABASE_URL`: the connection string the app uses. On Neon, this is the pooled URL.
- `DIRECT_URL`: a direct, non-pooled connection used by Prisma Migrate. On Neon, it's the same URL without `-pooler` in the host. Locally it can be the same as `DATABASE_URL`.

```bash
# 4. Create the tables
npx prisma migrate deploy

# 5. Load sample data (pods, 32 employees, 20 brands, holidays, leaves, settings).
#    Holidays and leaves are placed in NEXT month, so the demo works whenever you run it.
npm run db:seed

# 6. Start the app at http://localhost:3000
npm run dev

# 7. Run the tests
npm test
```

Other scripts: `npm run build`, `npm run lint`, `npm run try:generate` (prints a generated roster summary without saving it), `npm run try:api`.

---

## Sample data

- 32 employees in 4 pods (each with a lead), 20 brands
- 16 brands (80%) have a single employee handling all processes; 4 brands have 2 to 3 employees
- Includes a 365-day single-employee brand (Chai Tales), a brand with three employees on three processes (UrbanThread), a shared process needing 2 people on weekends (Glow Ritual), and employees assigned to more than one brand
- Public holidays and approved leaves are placed in next month, so the demo works whenever you seed

## Folder structure and architecture

```
prisma/
  schema.prisma          Data model
  migrations/            SQL migrations
  seed.ts, seed-data/    Sample pods, employees, brands, holidays, leaves, settings
src/
  lib/
    scheduler/           PURE roster generation: demand, weekly offs, repair pass, comp-off, week regeneration
    validator/           PURE checks: coverage, double booking, consecutive days, weekly offs, preferences, backup suggestions
    rosters/             Glue between the database and the pure functions: load, save, edits, leave, publish, CSV, views
    admin/               Server actions and schemas for the admin screens
    api/                 Request parsing and error handling for API routes
    dates.ts             Date-only helpers ("YYYY-MM-DD" strings)
    loadRosterInput.ts   Loads everything a month needs from the database into one plain object
  app/
    page.tsx             Dashboard (generate, list rosters)
    roster/[id]/         Roster pages: Company, Pod, Brand, Process, Employee, Versions
    employees/ pods/ brands/ processes/ coverage-rules/ assignments/ holidays/ leaves/ settings/
    api/                 REST routes: generate, roster, entry edits, undo, reset, leave, assign-backup,
                         regenerate-week, publish, reopen, export, delete, prune-drafts
  components/            UI (roster grid, dialogs, issue cards, admin tables)
tests/                   Vitest tests for scheduler, validator and roster logic
```

### Pure core, thin edges

The **scheduler** (`src/lib/scheduler`) and the **validator** (`src/lib/validator`) are **pure functions**. Plain data goes in and a result comes out. They make no database calls, have no side effects and don't depend on the clock. `generateRoster(input)` returns entries plus every remaining issue; `validateRoster(input)` returns issues.

API routes and server actions stay thin. They load data (`loadRosterInput`), call the pure functions, and save the result.

Why I did it this way:

- **Testable.** Every scheduling rule can be tested with small hand-made inputs, with no database. Most of the tests are of this kind.
- **Predictable.** The same input always gives the same roster (inputs are sorted by id), which makes bugs reproducible.
- **One source of truth for rules.** The same validator runs after generation, after every edit, when a page loads, and before publishing, so a rule can't be checked in one place and forgotten in another.
- **Easy to change.** The scheduling strategy can be replaced without touching the UI or the database code.

---

## Assumptions

Each of these is a starting point and can be changed without code changes, unless noted.

| Assumption                       | Default                                                                                                                                                                                                                                                                                                    | Where to change it                                              |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Weekly offs per week**         | 1 per calendar week (Monday–Sunday). Partial weeks at the month's edges get a proportional share.                                                                                                                                                                                                          | Settings page (global), and per employee on the Employees page. |
| **One shift per day**            | Each employee has exactly one status per day: Working, Weekly off, Holiday, Leave or Comp-off. There is no concept of hours or multiple shifts.                                                                                                                                                            | Built into the data model (not configurable).                   |
| **Comp-off rule**                | Working on a Sunday or a public holiday, on a process that is open that day, earns one comp-off credit. Credits are shown but not scheduled automatically; a comp-off day is taken by adding a leave of type COMP_OFF.                                                                                     | Settings: `compOffOnHolidayWork` turns earning on or off.       |
| **Allocation percent**           | Each assignment has a share of the employee's time (1–100%). If someone works on a day when several of their processes are open and the shares add up to more than 100%, that is a `DOUBLE_BOOKED` issue. Allocation does not change how coverage is counted.                                              | Assignments page.                                               |
| **Max consecutive working days** | 6                                                                                                                                                                                                                                                                                                          | Settings page (global), and per employee.                       |
| **Date handling**                | All roster dates are date-only `YYYY-MM-DD` strings, stored as SQL `DATE`, with no time of day. Weeks run Monday to Sunday. Timestamps such as "created" and "published" are shown in one display time zone.                                                                                               | `DISPLAY_TIME_ZONE` env variable (default `Asia/Kolkata`).      |
| **Holidays**                     | An employee gets a Holiday only if **all** their processes are closed that day. If one of their processes runs 365 days, they stay available.                                                                                                                                                              | Holidays page and each process's calendar type.                 |
| **Backups**                      | An assignment can be PRIMARY or BACKUP, and both count toward coverage. Suggested backups for a gap exclude that process's primaries and people on holiday or comp-off. Same-pod colleagues and people who are free that day rank first. "Assign backup" adds a one-day cover, not a permanent assignment. | Assignments page (roles). The ranking itself is in code.        |
| **Minimum staff**                | Each process has a default minimum (1). Coverage rules can override it for a weekday or a specific date, and a rule of 0 closes the process that day.                                                                                                                                                      | Processes and Coverage Rules pages.                             |

---

## Tell us how you think

**1. How I modeled employees, brands, processes, pods, and relationships**

I kept the brand's **operating calendar** separate from the employee's **schedule**, because they answer different questions.

- A **Brand** has **Processes** (CS, ACC, Retention, NDR).
- Each process has a **calendar type** and a default minimum staff. **Coverage rules** override that minimum for a weekday or a specific date.
- An **Employee** belongs to one **Pod**, and a pod has a lead.
- The link between people and work is an **Assignment** (employee × process), with a role (PRIMARY or BACKUP) and an allocation percent.

A brand handled by one person is simply a brand whose processes all have the same single assignee, so it needs no special case in the model. A **Roster** is a versioned month with one **RosterEntry** per employee per day. Manual edits are recorded as **RosterEdit** rows (for undo), and one-day backups as **TemporaryCover** rows.

**2. How the system generates a roster and checks constraints**

First I turn every process's calendar and coverage rules into a daily "required staff" number (`buildDemand`). Then the generator:

1. locks manual edits and approved leave;
2. marks holidays for people whose processes are all closed;
3. orders employees from most to least constrained (sole owners and 365-day processes first);
4. places each person's weekly offs on the days where they are least needed, while keeping working streaks under the limit;
5. fills the rest with working days;
6. runs a repair pass that moves weekly offs to close coverage gaps, re-validating after each move.

The validator then checks coverage, double booking, consecutive days, weekly offs and preferences, and returns every problem with a plain-English message.

**3. How single-resource and multi-employee brands are handled**

The same code handles both; the difference shows up in the numbers. For a single-resource process, every weekly off is a day nobody covers. The generator knows this person has no slack and gives them first pick, and the Brand view labels them "Sole resource." For a multi-employee process, the generator looks at each day's spare staff (how many people above the minimum are still working). It puts an employee's weekly off where the process can best spare them, and avoids days when colleagues are already off. For example, Glow Ritual's CS needs 2 on weekends, which leaves no spare staff, so weekdays are preferred for those two people's offs. When one person on a multi-employee brand takes leave, the impact banner says whether the remaining people still cover each process.

**4. What happens when the employee managing all processes for a brand is unavailable on a required day**

The day becomes a **HARD** issue for every process of that brand. It is never hidden. The day shows a red mark in the grid, the Brand view shows red bars, and the issue explains why (for example, "Rohan Mehta is on approved leave"). The issue lists up to three suggested backups, ranked, with reasons and warnings (such as "would be 6 days in a row" or "earns a comp-off"). One click assigns a backup as a one-day cover; the issue then clears, and Undo removes the cover again.

**5. How conflicting requirements or insufficient staffing are handled**

- **HARD beats SOFT.** Client coverage and work-rule limits come before preferences. A preferred off day is only a tie-breaker when two days cost the same.
- **No silent failures.** When there simply aren't enough people, the generator does its best and returns the gaps as issues rather than pretending the roster is valid.
- **Edits are checked.** If a manual edit creates new HARD issues, a dialog lists them before you keep it.
- **Publishing needs a reason.** A roster with HARD issues can only be published with a written note.
- **Regeneration never makes things worse.** "Regenerate affected week only" is refused if it wouldn't lower the HARD count.

**6. What is automated vs left under human control, and why**

Automated: working out demand, placing weekly offs, the repair pass, validation, backup ranking, comp-off credits, and the leave impact analysis. These are mechanical and error-prone by hand.

Left to the manager: approving leave, choosing which backup to assign, keeping or reverting a risky edit, deciding to publish with known issues, and reopening a published roster. These decisions involve people and client relationships, and the manager is accountable for them. The tool gives them the facts and consequences, but it doesn't make the call. This is also why assigning a backup is a click per gap and not automatic.

**7. What I would change if the team and brand count doubled**

- **Store validation results.** Today issues are re-computed on every page load, and the dashboard re-validates every listed version. I'd save issues with each roster and re-check only when data changes.
- **Bulk actions.** "Assign the top backup to all gaps," with a preview, so a manager isn't clicking hundreds of times.
- **Pod-level ownership.** Logins and roles so each pod lead manages their own pod and the ops manager sees everything.
- **Planned backups.** A standing backup for every sole-resource brand, because the number of single-employee gaps grows with the brand count.
- **A smarter solver.** The greedy generator plus repair pass is fast and explainable. At a larger scale I'd consider a constraint solver for weekly-off placement, while keeping the same validator as the judge.

**8. What I would improve first with one more week**

The issues found in my own end-to-end test:

1. Deleting a leave should restore the roster days it changed, and the validator should flag a Leave day that has no leave record behind it.
2. The roster CSV should include backup covers, so the exported file shows who is covering what.
3. A bulk "fill gaps with suggested backups" action.
4. When two days cost the same, the generator should honour preferred off days (today one employee's Saturday preference is ignored even though it would cost nothing).
5. The Employee calendar should show HARD issues and the person's preferred off day.
6. Comp-off credits should be tracked across months and offered for scheduling.

---

## Known limitations and future work

- **No authentication or roles.** Anyone who can open the app can change anything.
- **Deleting a leave doesn't restore roster cells.** Days already set to Leave in a roster stay that way, and this isn't flagged as an issue.
- **The CSV export doesn't show temporary backup covers.**
- **Fixing gaps is one backup at a time.** There is no bulk assignment.
- **Preferences are weak.** A preferred off day is only a late tie-breaker in weekly-off placement and is sometimes missed even when it would cost nothing.
- **Comp-off credits are not scheduled or carried over.** They are shown per month only.
- **The Employee calendar** doesn't yet mark HARD issues, even though its legend lists that marker.
- **Several versions of the same month can be published at once.** Nothing enforces one published version per month.
- **No shifts or hours.** It's one status per person per day.
- **No notifications.** Nothing is sent to employees or pod leads.
- **Performance.** Issues are re-computed on every load, which is fine at the current size but should be stored at a larger scale.

---

## Demo scenario

After `npm run db:seed` and `npm run dev`, open http://localhost:3000:

1. **Generate.** On the dashboard, next month is preselected. Click **Generate roster**; it opens the new draft.
2. **Inspect the grid.** Look at the HARD/SOFT counts in the header and the red marks above days with HARD issues. Open **Issues** to filter them and read the explanations.
3. **Single-employee brand.** On the **Brand** tab, pick **Chai Tales** (every process runs 365 days, and Rohan Mehta is the sole primary on ACC and NDR). Red bars show the days nobody covers. Click a day to see who is working and who is off.
4. **Multi-employee brand.** Pick **UrbanThread** (Arjun on CS, Divya on ACC, Harsh on NDR) or **Glow Ritual** (Pooja and Siddharth share CS, which needs 2 on weekends).
5. **Employee with a preference.** On the **Employee** tab, pick **Meera Desai** (prefers Saturdays off) to see her month, brands and comp-off credits.
6. **Add a Sunday leave.** Go back to **Company** and click **Add leave**. Choose Rohan Mehta, a Sunday he is working, and type Sick. The banner reports new HARD issues for Chai Tales ACC and NDR, with suggested backups.
7. **Assign a backup.** Click **Assign backup** on the top suggestion for each gap. Each row turns green, and the HARD count drops back.
8. **Try a risky edit.** Click a cell (for example, the CS backup Vikram Joshi on that same Sunday) and set **Weekly off**. A dialog warns that it creates a new HARD issue. Try **Cancel (revert)**, then try **Confirm** and **Undo last change**.
9. **Leave on a multi-employee brand.** Add leave for Arjun Malhotra on a weekday. The banner shows "UrbanThread: remaining 2 employees cover ACC and NDR" and "CS now has no coverage on …".
10. **Publish and export.** Click **Publish**. It is blocked and lists the HARD issues. Write a note and choose **Publish with known issues**; the roster becomes read-only. Click **Export roster CSV** and **Export issues CSV**, then **Reopen as draft**.
11. **Versions.** Open the **Versions** tab to see and open earlier versions of the month.

To clean up afterwards, delete the demo leaves on the **Leaves** page and delete test drafts with the bin icon on the dashboard.
