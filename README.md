# ACCA Study Companion

Build a calm, simple personal ACCA study tracker for one user (Blaise), in British English. Use Lovable Cloud for email/password login and a database, so the data is private to the signed-in user (row-level security on every table) and works on phone and laptop.

Core idea: one page that shows where Blaise is in the ACCA qualification at a glance, plus a page per exam to plan and log study.

1. Exams (seed these for every new user, in this order and grouping, each with code and full name):
- Applied Knowledge: BT Business and Technology; MA Management Accounting; FA Financial Accounting
- Applied Skills: LW Corporate and Business Law; PM Performance Management; TX Taxation (UK); FR Financial Reporting; AA Audit and Assurance; FM Financial Management
- Strategic Professional, Essentials: SBL Strategic Business Leader; SBR Strategic Business Reporting
- Strategic Professional, Options (the user chooses 2 of 4): AFM Advanced Financial Management; APM Advanced Performance Management; ATX Advanced Taxation (UK); AAA Advanced Audit and Assurance
- Also: EPSM Ethics and Professional Skills Module (status only, no exam session)

2. For each exam store: status (Not started, Studying, Booked, Sat, awaiting result, Passed, Exempt, Failed, Not taking), exam session (month and year, sessions are March, June, September, December), score (0 to 100, pass mark 50), target study hours, notes. Options papers marked Not taking do not count towards progress.

3. Dashboard (home page):
- Progress summary: papers passed or exempt out of 13 required (3 Applied Knowledge, 6 Applied Skills, 2 Essentials, 2 Options), with a simple progress bar per level.
- Next exam card: the nearest booked exam, with a countdown in days.
- A list of all exams grouped by level, each row showing code, name, a status chip, session and score. Tapping a row opens the exam page.

4. Exam page: edit status, session, score, target hours and notes. A study log: add a session (date, minutes, topic, short note). Show total hours logged against the target hours as a progress bar, and the list of sessions, newest first, with edit and delete.

5. Style: calm and minimal. Neutral background, one muted accent colour (a deep teal), plenty of white space, readable 16px body text, clear status chips (grey Not started, blue Studying, amber Booked and Sat, green Passed and Exempt, red Failed). Light and dark mode. Mobile first. No emoji, no em dashes in any interface text, short plain labels.

Keep it simple: no notifications, no social features, no gamification.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f39d29c1-44fd-40cf-8c81-373cd53749f7).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
