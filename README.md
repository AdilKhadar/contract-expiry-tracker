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
- **Team:** who can sign in, and who can be set as a contract's owner.

Only the details typed into the form are stored. No contract files or
pictures are uploaded; "Where the signed copy is" is just a text box for a
folder path.

## Two modes

| | Demo mode | Shared mode |
|---|---|---|
| When | `src/firebase-config.js` is `null` (as shipped) | A Firebase config is pasted in |
| Data | Kept in each person's own browser | Kept in Firebase, the same for everyone |
| Sign-in | None; pick a name from "Change user" | Email and password, team members only |
| Starts with | 10 made-up contracts | Whatever the team adds |

Demo mode is for showing the idea. Don't put real contracts in it: nobody
else can see them, and clearing the browser deletes them.

## Before real contracts go in

Real contract values and vendor details would be stored on Google's servers
(Firebase). Check with your manager and IT that this is allowed under the
company's data rules **before** anyone enters real data. Until then, use demo
data only.

## Emails

Reminder emails are **not sent yet**. Sending them from Accor Outlook needs IT
to approve one of: an app registration in Microsoft 365, a shared mailbox the
tracker may send from, or a mail relay. Sending on a schedule also needs a
small server job, for example a Firebase scheduled function, which needs the
Firebase pay-as-you-go plan. The outbox page already shows exactly what each
email would say and when it would go out.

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

## Switch on shared mode (Firebase)

1. Go to [console.firebase.google.com](https://console.firebase.google.com),
   create a project. Google Analytics is not needed.
2. **Build → Firestore Database → Create database.** Pick a location near
   the UAE (for example `me-central2`, Dammam) and start in production mode.
3. **Firestore → Rules:** replace everything with the contents of
   [`firestore.rules`](firestore.rules) and click Publish.
4. **Build → Authentication → Get started → Email/Password → Enable.**
   Then **Authentication → Settings → User actions:** untick "Enable create
   (sign-up)" so only accounts you create can sign in.
5. **Authentication → Users → Add user** for each team member (email plus a
   temporary password). They can change it with "Forgot password".
6. **Authentication → Settings → Authorized domains → Add domain:**
   `<your-username>.github.io`.
7. **Firestore → Data → Start collection** named `members`. Add one document
   per person: the **document ID is their email in lower case**, with fields
   `name` (text, e.g. `Adil Khadar`) and `role` (text). After the first person
   exists, the others can also be added from the Team page in the app, but
   each person still needs the sign-in account from step 5.
8. **Project settings → Your apps → Web app (`</>`)**, register an app and copy
   the `firebaseConfig` object into `src/firebase-config.js`. These values are
   not secret: every Firebase website sends them to the browser. Sign-in and
   the rules are what protect the data.
9. Push to `main`. The site now asks people to sign in and shows the shared
   contracts.

## How it is built

- React 19 and Vite, plain CSS (`src/styles.css`).
- `shared/rules.js` holds every business rule: cancel-by dates, statuses,
  yearly cost, the reminder schedule, email wording and form validation. The
  tests are in `shared/rules.test.js`.
- `src/data/` has the two storage modes behind one interface:
  `localStore.js` (demo) and `firebaseStore.js` (Firestore and Firebase Auth).
- Firebase is only downloaded when a config is pasted in, so demo mode stays
  small.
