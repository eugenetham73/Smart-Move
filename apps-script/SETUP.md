# Setting up the results email (your Google Form + Gmail + private Google Sheet)

Form: **Details Form**, <https://forms.gle/ThESH9kmoU5ARBfg6> (questions: Name, Email Address)
Sheet: **Smart Move: Robot Mission: player responses** (private), <https://docs.google.com/spreadsheets/d/1iZIhAX6HnxtFp8DC8Ig9EWswFYLrVML2pSgA9jc_q6s/edit>

How it works at the booth:

1. A player finishes the game. The final screen shows a QR code.
2. They scan it. Your form opens with their **Name** and a **Game code** (their scores) already filled in.
3. They enter their **Email Address** and submit.
4. Only after they submit, the script emails them **their game scores** (rating, stars, readiness, coins, Eco points,
   stars for each mission) and the **diplomas we suggest for them**, based on the missions where they scored highest.
5. The private sheet gets one row: **Name**, **Email**, **Suitable diplomas**. Only you and the team members you add can open it.

## One-time setup (about 5 minutes)

1. Sign in as **eugenetham2026@gmail.com**, open <https://script.google.com> and click **New project**.
   Rename it *Smart Move backend*.
2. Delete the sample code, paste in the whole of `Code.gs`, and click **Save**.
3. Optional: in `SETTINGS`, add your team's emails to `TEAM_VIEWERS` or `TEAM_EDITORS`.
4. Choose **setup** in the function menu and click **Run**. Approve the permissions
   (**Advanced › Go to Smart Move backend (unsafe) › Allow**. The warning appears for any script you write yourself.)
   Setup will:
   - add a short-answer question **Game code** at the end of your form (filled in by the QR code)
   - turn on the automatic email for new submissions
   - print a **GAME LINK** in the execution log
5. Copy the **GAME LINK** line and send it to Claude. The game's QR code then fills in the name and scores.

## Test before the event

1. Run **sendTestEmail**: a sample results email arrives in your inbox.
2. Play to the end, scan the QR code, enter your email, and submit. You should get the email within a minute,
   and a row with your name, email and suitable diplomas should appear in the sheet.

## Good to know

- **Don't rename or delete** the Name, Email Address or Game code questions after setup. If you do, run **setup** again.
- **Daily email limit:** about 100 emails a day from a personal Gmail account. If you hit it, players still get a row
  in the sheet. Run **resendUnsent** the next day to send their emails.
- **Adding team members later:** add their emails to `TEAM_VIEWERS` / `TEAM_EDITORS` and run **shareSheet**.
  Link sharing stays off.
- **Full answers** (including each Game code) stay in the form's own **Responses** tab.
- **Closing the form after the event:** in the form, open **Responses** and turn off **Accepting responses**.
