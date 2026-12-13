# Contract Tracker

A website for the IT team to keep track of vendor contracts, so none of them
renews or runs out without anyone noticing.

- **Dashboard:** what is overdue, what needs a decision in the next 30 days,
  what is coming up in 90 days, and the yearly cost.
- **Contracts:** search, filter, sort and page through every contract. Click
  one to edit it, close it or delete it. Export the list to Excel (CSV).
- **Add contract:** a form that works out the **last day to cancel or renew**
  (end date minus notice period, for contracts that renew by themselves) and
  the reminder dates as you type. The Vendor box offers the saved vendors,
  and any other name can be typed in.
- **Reminders:** an outbox of the emails that would go out: 90, 60, 30 and 7
  days before each cancel-by date, a Monday nudge for anything overdue, and a
  Sunday summary for the team.
- **Categories** and **Vendors:** the team's own lists for the Category and
  Vendor boxes. A category that contracts use can only be removed by moving
  those contracts to another one; "Other" always stays.
- **Team:** the names in the "Change user" switcher, and who can be set as a contract's owner.

Only the details typed into the form are stored. No contract files or
pictures are uploaded; "Where the signed copy is" is just a text box for a
folder path.

## Two modes

| | Demo mode | Shared mode |
|---|---|---|
| When | `src/firebase-config.js` is `null` | A Firebase config is in (as now) |
| Data | Kept in each person's own browser | Kept in Firebase, the same for everyone |
| Sign-in | None; pick a name from "Change user" | None yet; same "Change user" switcher |
| Starts with | 10 made-up contracts | Whatever the team adds |

Demo mode is for showing the idea. Don't put real contracts in it: nobody
else can see them, and clearing the browser deletes them.

## Before real contracts go in

Real contract values and vendor details would be stored on Google's servers
(Firebase). Check with your manager and IT that this is allowed under the
company's data rules **before** anyone enters real data. Until then, use demo
data only.

## Emails

Every morning at 8:00 Dubai time, a GitHub Actions job
([`.github/workflows/reminders.yml`](.github/workflows/reminders.yml)) runs
[`mailer/send-reminders.js`](mailer/send-reminders.js). It reads the contracts
and team from Firestore, works out which reminders are due that day with the
same rules as the Reminders page, and sends them through Gmail. It is free:
GitHub Actions costs nothing for a public repository, and Gmail allows about
500 emails a day.

It needs two repository secrets (Settings → Secrets and variables → Actions):

- `GMAIL_USER`: the Gmail address the emails come from.
- `GMAIL_APP_PASSWORD`: an app password for that address. Turn on 2-Step
  Verification on the Google account, then create one at
  myaccount.google.com/apppasswords. Never put it in the code.

To send yourself a test: Actions → Send reminder emails → Run workflow, and
type your address in the box. To see what today's run would send without
sending anything: `DRY_RUN=1 node mailer/send-reminders.js` (after `npm ci` in
`mailer/`).

Addresses ending in `@example.com` are placeholders and are skipped. GitHub
pauses scheduled jobs in a repository that has had no activity for 60 days;
if that happens, re-enable it on the Actions tab.

## Run it on your computer

Needs Node.js 20 or newer.

```
npm install
npm run dev       # http://localhost:5173, reloads as you edit
npm test          # checks the date, status, reminder and import rules
npm run build     # the finished site goes into dist/
```

## Put it online (GitHub Pages)

1. Create a GitHub repository and push this folder to its `main` branch.
2. In the repository: **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` runs the tests, builds the site and publishes it at
   `https://<your-username>.github.io/<repository-name>/`.

The site uses `#/` links (for example `.../#/contracts`), so refreshing any
page works on GitHub Pages.

## Shared mode (Firebase)

The site is connected to the Firebase project `contract-expiry-tracker`
(Firestore, location `me-central1`, Doha), so everyone sees the same
contracts, team list, categories and vendors. The settings are in
[`src/firebase-config.js`](src/firebase-config.js); set it to `null` to go
back to demo mode.

There is **no sign-in** while this is a mock-up. Each person picks their name
with "Change user" at the bottom left, and the choice is remembered in their
browser. That means anyone who has the link can read and change the data, so
only made-up contracts should go in. Before real contracts are added, add
sign-in or a team code and check it in [`firestore.rules`](firestore.rules).

To change the rules: Firebase console → Firestore Database → Rules, paste the
contents of `firestore.rules`, then Publish.

## How it is built

- React 19 and Vite, plain CSS (`src/styles.css`).
- `shared/rules.js` holds every business rule: cancel-by dates, statuses,
  yearly cost, the reminder schedule, email wording and form validation. The
  tests are in `shared/rules.test.js`.
- `src/data/` has the two storage modes behind one interface:
  `localStore.js` (demo) and `firebaseStore.js` (Firestore and Firebase Auth).
- Firebase is only downloaded when a config is pasted in, so demo mode stays
  small.
