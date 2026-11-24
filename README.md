# LeadFlow

A bilingual (English and Arabic, right to left) CRM and lead pipeline for freelancers and small teams: a kanban board of deal stages, contacts, notes, follow-up reminders and a live dashboard. Hosted as an interactive demo on Vercel.

**Live demo:** https://leadflow-pi-two.vercel.app

![Pipeline](docs/pipeline.png)

| Dashboard | Lead page | Arabic (RTL) | Phone |
|---|---|---|---|
| ![Dashboard](docs/dashboard.png) | ![Lead](docs/lead.png) | ![Arabic pipeline](docs/pipeline-ar.png) | ![Mobile Arabic](docs/mobile-ar.png) |

## What it does

- **Pipeline (kanban):** six stages (New, Contacted, Qualified, Proposal, Won, Lost). Drag a card to another column, or open the lead and pick a stage (works on phones and with the keyboard). Each column shows its count and total value.
- **Leads and contacts:** name, company, job title, email, phone, source, deal value, owner, tags. Search and filter by stage and source.
- **Notes timeline:** free-text notes plus an automatic entry on every stage change.
- **Follow-up reminders:** each lead can have dated follow-ups. Overdue, due today and upcoming are worked out from the date, never stored. Complete or snooze from the Follow-ups page, the dashboard or the lead. Moving a lead to Won or Lost completes its open follow-ups. Cards in the pipeline show the next follow-up in red when it is late.
- **Dashboard:** open pipeline value, weighted forecast (value times a fixed probability per stage), won this month, win rate, value by stage, lead sources, follow-ups to do now, leads with no follow-up, recent activity.
- **Arabic and English:** one switch flips language, direction (`dir=rtl`), numbers, dates and currency through `Intl`. CSS uses logical properties, so RTL needs no second stylesheet. Four currencies (USD, EGP, SAR, EUR).
- **Phone layout:** the sidebar becomes a drawer, the board scrolls sideways, tables turn into cards.

## How it is built

- Frontend: plain HTML, CSS and ES modules. No framework, no build step. Every rendered value goes through an `esc()` helper, so names and notes cannot inject HTML.
- Backend: one serverless function (`api/data.js`) that applies validated operations (`lead.save`, `lead.move`, `note.add`, `task.add`, ...) and returns the data with derived statuses and dashboard numbers.
- Business rules live in `api/_logic.js` as pure functions (validation, stage moves, follow-up state, stats, seed data). The server recalculates everything. It never trusts a stage state, total or status sent by the browser.
- Storage: Vercel Blob. Each save writes a new versioned file and deletes the old one, so a read never hits a cached copy.

```
public/    index.html, app.js, i18n.js, styles.css
api/       data.js (HTTP + storage), _logic.js (rules, seed data)
test/      logic.test.mjs
docs/      screenshots
```

## Run it

```bash
npm install
npm test                 # business-rule tests
npm run dev              # local server on :3100, in-memory data, no Vercel account needed
```

To deploy: `vercel deploy`, then create a Blob store (`vercel blob create-store leadflow-demo-db --access public`) so `BLOB_READ_WRITE_TOKEN` is set.

## Checked

`npm test` covers follow-up states, validation, stage moves (including reopening), snoozing, cascade delete and stats. The live demo was also driven in a real Chrome browser: create a lead through the form, drag it between columns, add a note and a follow-up, win it, complete an overdue follow-up, search after a reload, Arabic RTL, and a phone-width layout check. A note containing an HTML tag renders as text.

## Honest limits

This is a portfolio demo, not a CRM product.

- **Shared demo data.** Every visitor edits the same dataset. It resets to seed data every 6 hours, and Settings has a reset button. Concurrent writes are last writer wins.
- **No sign-in, no teams.** There are no accounts, roles or per-user data. A real version needs authentication and a Postgres database.
- **Reminders are in-app only.** Nothing is emailed, texted or pushed. You see overdue items when you open the app.
- **No email or calendar sync, no import or export, no custom fields or pipelines, no automation.**
- **Sample content is English.** Seed names and notes are in English, so Arabic mode translates the interface, not the data you type.
- **Compared with HubSpot, Pipedrive or Zoho CRM:** those have email sync, automation, reporting, integrations, mobile apps and team permissions. LeadFlow covers the core loop (capture, qualify, follow up, close) with a clean bilingual interface, and is meant to show the engineering, not replace them.
- All people, companies and amounts are synthetic. Email addresses use the reserved `.example` domain.

## Credit

Product direction and scope: Nada Gamal. Implementation is AI-assisted. MIT licensed.
