# Gilbert Expenses v51: how to deploy

v51 = v50 plus one bug fix: **amounts showed as 0.00 after a reload.** No database change.

## v51 in one minute
1. Upload `app.js`, `index.html` and `sw.js` to the root of the `gilbert-expenses` repo, replacing the old ones. Keep your `app-early.js`, `app.css`, `fonts/`, icons and `manifest.json` (unchanged; only their `?v51` query changed).
2. Open the app and tap the "Update ready" bar (or close and reopen it twice). The cache is now `gilbert-expenses-v51`.

## The fix
- The comma formatter turns typed `5000` into `5,000`, and that string is what gets saved. On the next render, rows are built as `<input type="number" value="5,000">`. A number field can't hold a comma, so the browser blanked it before the formatter turned the field into a text box, and the formatter copied the blank. The saved amount was never lost (totals still counted it), only the box showed the `0.00` placeholder.
- The formatter now falls back to the field's `value` attribute when the browser has blanked it. One line, in the money-input block near the end of `app.js`:
  `const p=m.value!==""?m.value:m.getAttribute("value")||"";`
- Affected every list row with an amount: Savings allocations, bills, debts owed, CC Split stores, Hangout items, goals (target and saved), sinking funds, wishlist, What-If purchases, subscriptions, installments and debt payoff.
- **Readable source:** this was patched in the minified `app.js`. Make the same change in `app/app.js` (the `if (m.type === "number")` branch of the money formatter) before you next run `make/make_min.py`, or the fix will be lost.

## Tests (v51)
Chromium: typed 5000 into all 19 amount rows, reloaded. Before: 19 of 19 blank. After: 19 of 19 show `5,000`. No JS errors. (Run without your `app-early.js`, which I didn't have.)

---

# Earlier: v50 — how to deploy

v50 = v49 plus **back-dated deposits and withdrawals** on each Savings Allocation, and a **Safari/iPhone (WebKit) pass** with fixes. Same security policy (no inline styles or scripts), no database change.

## v50 in one minute
1. Upload the contents of `gibsxpenses-v50.zip` to the root of the `gilbert-expenses` repo, replacing `index.html`, `sw.js`, `app.css`, `app.js`, `app-early.js` and `fonts/`. Keep your icons and `manifest.json`.
2. No database change. The new fields (`intOpen`, `intLog`, `intSet`) are added inside each allocation in the same encrypted cloud copy. v48/v49 data and backups still load, and the v49 fields are kept up to date so an older copy of the app still works.
3. Open the app and tap the "Update ready" bar (or close and reopen it twice). The cache is now `gilbert-expenses-v50`.

## Back-dated deposits / withdrawals
- Each allocation has a **± Deposit** button next to ⚙. It opens: Deposit/Withdrawal, amount (a minus amount is always a withdrawal), a **date** (default today; future dates refused; up to 2 years back) and an optional note, plus a history list (date, ±amount, note) with ✕ to delete.
- The interest is **rebuilt** from an opening balance, every dated change and the settings history. A deposit logged late gives exactly the same balance as one logged on the day, including correcting a monthly credit that was already posted. Deleting an entry recomputes (Undo brings it back). Re-running is idempotent.
- Settings stay **non-retroactive**: a rate/tax/schedule change applies from the day you make it (kept in `intSet`).
- Typing a new balance in the balance box is still a change dated **today** (it becomes a "balance edited" entry).

## Safari / iPhone fixes (found with Playwright WebKit, iPhone 13 emulation, not a physical iPhone)
- Dropdowns (interest schedule, deposit type, category, ledger, bill settings, month/profile pickers) rendered as WebKit's light native control with nearly unreadable text. They now use `appearance: none` with the app's own arrow, the same as the other dropdowns. "monthly" is no longer cut off as "monthl".
- WebKit spin buttons hid the digits in the narrow interest %/tax % boxes; removed there (iOS has none anyway).
- `88dvh` / `100dvh` now have a `vh` fallback for iOS before 15.4.
- Service-worker registration now ignores a missing registration object instead of throwing.

## Tests (v50)
Chromium, both `app/` and `app-min/`: smoke 47/47, density 47/47, csp 92/92, v46 99/99, v48 75/75, v49 62/62, **v50 33/33**. WebKit (iPhone 13) on `app-min/`: see `_smoketest/wk-v50-app-min-*-results.txt` and the new `wk-checks.js`. Screenshots: `_visual/v50/`.

## Limits
- A deposit dated before the app's interest history began (for a v49 allocation, that is the day v50 first opened it) is added as "that deposit plus its own interest since that date". Deleting it reverts exactly.
- Dates go back two years at most.
- Safari checks were done in WebKit emulation, not on a real iPhone.

## Building
Edit `app/`, then run `python3 make/make_min.py`. Do not run `make/make_app.py`. `v49-snapshot/` is the untouched v49 source.

---

# Earlier: v49 — how to deploy

v49 = v48 plus **bank-style savings interest**. The interest on each Savings Allocation is now worked out the way MariBank, Maya and GoTyme do it: every day on that day's balance, credited on the bank's schedule, with your own tax %, a 365/360-day option and tiered rates. Same security policy (no inline styles or scripts), no database change.

## v49 in one minute
1. Upload the contents of `gibsxpenses-v49.zip` to the root of the `gilbert-expenses` repo, replacing `index.html`, `sw.js`, `app.css`, `app.js`, `app-early.js` and `fonts/`. Keep your icons and `manifest.json`.
2. No database change. The new fields are added to each allocation inside the same encrypted cloud copy; an older device/backup without them still loads.
3. Open the app and tap the "Update ready" bar (or close and reopen it twice). The cache is now `gilbert-expenses-v49`.

## What changed in the interest maths
- **Daily interest = that day's balance × annual rate ÷ 365 (or 360), minus withholding tax** (20% by default, editable per allocation).
- **Paid daily**: each day's net interest (rounded to the nearest centavo; the sub-centavo remainder is carried) is added to the balance and compounds daily.
- **Paid monthly**: accrues daily on the daily balance and is credited at the end of the month (it lands on the 1st, like GoTyme), or on a **credit day** you pick (31 always means the last day of the month).
- **Paid yearly**: credited on the anniversary of the start date.
- **Deposits and withdrawals count from the day they happen.** Every save notes any balance change that did not come from interest as a dated deposit/withdrawal (`intHist`), so a ₱50,000 deposit on the 16th earns from the 16th only. Typing, transfers, chat commands and ledger moves are all noticed. Old data starts clean: nothing is back-dated.
- **Catching up when you open the app is done day by day**, so the result is the same whether you open it on day 10 and day 30 or only on day 30 (tested).
- **Yearly estimate** (the "≈ …/yr" line and the Est. interest total) is now a 365-day projection that includes compounding, and shows the net effective yield.
- **Month-end drift fixed**: a credit day of 31 stays on the 31st (Jan 31, Feb 28, Mar 31, Apr 30…) instead of sliding to the 28th for good.
- **Tiered rates**: bands of the balance (up to ₱X at r%, …, above that at r%). "Each part earns its band's rate" (Maya style) or "the whole balance earns its band's rate" (how MariBank words its ₱1,000,000 threshold).
- **Plan-tab Savings Interest Calculator** uses the same engine, with its own **tax %**, **year length** and a **bank preset**.
- Changing a setting (rate, tax, schedule, tiers) first settles everything owed under the OLD setting through yesterday; the new setting starts today.

## Bank presets (⚙ on an allocation, or Bank preset in the calculator). Every value stays editable. Checked Dec 10, 2026.
| Preset | Rate | Tiers | Accrual / credit | Basis | Tax | Source |
|---|---|---|---|---|---|---|
| MariBank Savings | 3.25% p.a. up to ₱1,000,000; 3.75% above | whole-balance band | credited daily on the previous day's balance | 365 (not stated by the bank, assumed) | 20% | maribank.ph/fees-rates, maribank.ph/product/savings |
| Maya Savings | 3% p.a. base on the whole balance (since Apr/May 2026); boosts 5%–15% p.a. on the first ₱100,000 only | first band ₱100,000 (type your boosted rate there), then 3% | end-of-day balance × rate × 1/365, credited the next day | 365 | 20% | mayabank.ph/savings, mayabank.ph/highinterestsavings |
| GoTyme GoalSave | 3.0% p.a. flat since Jan 1, 2026 (was 3.5%) | none | accrues daily on the end-of-day balance, credited on the 1st of the next month | 365 | 20% | gotyme.com.ph/save-and-invest, gotyme.com.ph/account-terms-and-conditions |
Picking MariBank, Maya or GoTyme as the bank on an allocation that has no rate yet fills in that preset automatically (allocations that already have a rate are never touched).

## Upgrading existing data
New fields (all optional): `intPreset`, `intDays` (365/360), `intCreditDay`, `intAnchor`, `intTiers`, `intTierMode`, `intHist`, `intLast`. On the first open, each allocation keeps the schedule it was on (a monthly one keeps its credit day, a yearly one its anniversary). `lastAccr` now means "interest has been processed through this date".

## Tests (v49)
Both `app/` and `app-min/`: `smoke.js` 47/47 (run with `VER=v49`), `density.js` 47/47, `csp.js` 92/92, `v46.js` 99/99, `v48.js` 75/75 (run with `VER=v49`) and the new **`v49.js` 62/62** (worked examples at the centavo, deposits/withdrawals, tiers, 360-day, 31st anchoring, catch-up idempotence incl. a one-year gap, estimates, legacy payload, ⚙ panel, calculator, files). Results are in `_smoketest/v49-app-*-results.txt` and `_smoketest/v49-app-min-*-results.txt`. Screenshots: `_visual/v49/`.

## Limits
- The banks do not publish how they round. v49 credits whole centavos rounded to the nearest and carries the remainder, so over a month it can differ from the bank's statement by a centavo or two.
- Only fully elapsed days are accrued (through yesterday). Today's interest shows tomorrow.
- A deposit or withdrawal is dated the day the app saw it saved. If you log last week's deposit today, it counts from today.
- Maya's boost changes month to month; type your current boosted rate into the first band. A Maya page footnote mentions 3.5% above ₱100,000; the base-rate text says 3% on the whole balance, so the preset uses 3%.
- Withholding tax is a flat %. The "Est. interest" total is an estimate from today's balance and settings.
- Not tested on Safari/iPhone.

## Building
Edit `app/`, then run `python3 make/make_min.py`. Do not run `make/make_app.py`. `v48-snapshot/` is the untouched v48 source.

---

# Earlier: v48 — how to deploy

v48 = v47 plus a rebuilt **Corporate salary** section (Expenses tab → Corporate Salary): correct 2026 rates, take-home per payday, a **day-off picker**, weekend/holiday payday shift, allowances & deductions, the ₱90,000 cap, a payslip check and auto-logging your salary. Same security policy (no inline styles or scripts), no database change.

## v48 in one minute
1. Upload the contents of `gibsxpenses-v48.zip` to the root of the `gilbert-expenses` repo, replacing `index.html`, `sw.js`, `app.css`, `app.js`, `app-early.js` and `fonts/`. Keep your icons and `manifest.json`.
2. No database change. The new settings sync through the same encrypted cloud copy.
3. Open the app and tap the "Update ready" bar (or close and reopen it twice). The cache is now `gilbert-expenses-v48`.

## Rates (checked Dec 2026, sources are in comments in `app.js`)
- **BIR withholding tax: fixed a real bug.** v47 used the 2018–2022 table (20/25/30/32/35%). v48 uses the **2023-onwards table** (RR 11-2018 Annex "E"): monthly ₱0 up to ₱20,833; 15% over ₱20,833; ₱1,875 + 20% over ₱33,333; ₱8,541.80 + 25% over ₱66,667; ₱33,541.80 + 30% over ₱166,667; ₱183,541.80 + 35% over ₱666,667.
- **SSS** (Circular 2024-006, RA 11199; unchanged for 2026): 15% of MSC, you 5%, employer 10%. MSC ₱5,000–₱35,000 in ₱500 steps. The part above ₱20,000 goes to the MPF. EC is ₱10 below ₱15,000 MSC, ₱30 from ₱15,000.
- **PhilHealth** (RA 11223, Circular 2020-0005, Advisories 2025-0002 and 2026-0042): 5% of basic pay, floor ₱10,000, ceiling ₱100,000, split 50/50.
- **Pag-IBIG** (HDMF Circular 460, Feb 2024): 2% each on up to ₱10,000 (max ₱200 each). You pay 1% if your pay is ₱1,500 or less.
- **₱90,000 cap** (NIRC Sec. 32(B)(7)(e) as amended by TRAIN, RR 11-2018): 13th month **plus** other bonuses and benefits, combined. De minimis ceilings: rice ₱2,000/month, uniform ₱6,000/year, laundry ₱300/month, medical allowance for dependents ₱1,500/semester. Any amount above a ceiling counts toward the ₱90,000 cap.

## What's new (all inside the Corporate Salary section; each part is a collapsible row with a short summary)
- **Take-home per payday.** A card shows each payday's real date, the net amount, the period it covers and its working days, plus the month total and a "See the breakdown" table. Contributions and tax are split **evenly** by default. You can change that in ⚙️ Payday & deduction settings to "all on the 15th" or "all on the 30th".
- **Weekend/holiday payday shift.** A payday on a Saturday, Sunday or a holiday you marked moves to the **previous working day** (default). You can choose next working day or no shift instead. This applies to the countdown, the Plan calendar, cash flow, free-to-spend and the cutoff counter.
- **🗓️ Days off & working days (day-off picker).** Tap your usual weekly days off (none are picked at first). The month calendar below lets you change any single date. In **Day off / working** mode, tapping a date flips it. Changed dates get a purple outline, and tapping again goes back to your weekly pattern. **Holiday** mode cycles regular → special → none. **Absent** mode marks an absence (only on a working day). It shows working days for 1–15 and 16–end. It also drives absence deductions, the daily rate (optional "cutoff pay ÷ working days"), the overtime calculator's day type (a new date field: a day off becomes "rest day", a holiday on a day off becomes "holiday + rest day") and grey/marked days on the Plan calendar. "Clear this month's changes" resets only that month. Days off never move a payday; only weekends and holidays do.
- **Allowances & deductions.** Add from presets (rice, clothing, laundry, medical, other non-taxable, taxable allowance, HMO, SSS/Pag-IBIG/company loans, tardiness, other). Set each one per cutoff or per month. Taxable ones feed into withholding tax. Amounts over a de minimis limit are flagged.
- **13th month, bonuses & ₱90k cap.** Add this year's bonuses. A bar shows what's counted, the room left, and any taxable excess with an extra-tax estimate.
- **Payslip check.** Pick a payday and type the lines from your payslip (blank lines are skipped). Lines more than ₱5 off the estimate are highlighted. "Compare & save" keeps a history; checking the same payday again replaces it.
- **Auto-log my take-home.** One switch creates a v46 recurring *income* rule on your corporate paydays. It posts on the shifted date with the current take-home and never posts the same payday twice, even if you change the shift setting later.
- **Cash flow and free-to-spend now use the take-home (net)**, not the gross.
- The assistant has a new read-only tool, `corporate_pay` (take-home per payday, days off, payslip differences). It respects "labels only".

## New saved keys (in backup, cloud sync and per profile)
`va_corp_pay` (settings, allowances/deductions, bonuses), `va_corp_days` (weekly days off, date changes, holidays, absences), `va_corp_payslips` (payslip history). `va_corp_ui` (which rows are open) stays on the device only.

## Tests (v48)
Both `app/` and `app-min/`: `smoke.js` 47/47 (run with `VER=v48`), `density.js` 47/47, `csp.js` 92/92, `v46.js` 99/99, and the new **`v48.js` 75/75** (rates, shift, take-home, cap, payslip, day-off picker, OT, auto-log, sync keys, AI tool, 44 px tap targets at 375 px in compact/comfortable/spacious and dark/light/amoled, 1280 px). Zero CSP violations and zero JS errors. Results are saved in `_smoketest/v48-app-*-results.txt` and `_smoketest/v48-app-min-*-results.txt`. Screenshots: `_visual/v48/` (390 and 1280 px, dark and light), made by `_smoketest/v48shots.js`.

## Limits
- Cutoffs are assumed to be 1–15 (paid on the 15th) and 16–end (paid on the 30th, or the last day of February), with no payroll lag.
- Contributions are computed on your basic monthly salary. Tax uses the monthly table on the whole month and is then split by your setting. Your payroll may do it slightly differently; use the payslip check to see the difference.
- Holidays are only the ones you mark (there's no built-in holiday list). The payday shift only looks at weekends and marked holidays.
- The auto-logged amount is the take-home at the time it posts. Nothing runs while the app is closed; missed paydays are caught up when you open the app.
- The Net Summary's corporate range is still the gross.
- Not tested on Safari/iPhone.

## Building
Edit `app/`, then run `python3 make/make_min.py`. Do not run `make/make_app.py`. `v47-snapshot/` is the untouched v47 source.

---

# Earlier: v47

v47 = v46 plus one layout change: **CC Split, Hangout and Plan are one column on every screen size.** Nothing else changed: same features, data and security policy.

## v47 in one minute

1. Upload the contents of `gibsxpenses-v47.zip` to the root of the `gilbert-expenses` repo, replacing `index.html`, `sw.js`, `app.css`, `app.js`, `app-early.js` and `fonts/`. Keep your icons and `manifest.json`.
2. No database change.
3. Open the app, tap the "Update ready" bar (or close and reopen it twice). The cache is now `gilbert-expenses-v47`.

## What changed
- Since v43, on screens **900 px and wider** (computer, tablet in landscape) these three tabs put their sections in **two columns**. Each row was as tall as its tallest card, so a short card (People, Wishlist, Session history...) sat next to a tall one (Store purchases, "What If", Ledger) and left a big empty block beside it. On Plan the "What If" card also stuck out past the right edge of the page.
- v47 removes that two-column rule (`app.css`, the v43 "RESPONSIVE LAYOUT" block). The sections now stack in a single full-width column, the same width as the Expenses and Tracker tabs (up to 1240 px, 1400 px on very wide screens).
- Phones and screens under 900 px were already one column and look **pixel-for-pixel the same** as v46. Other tabs are unchanged.

## Tests (v47)
Both `app/` and `app-min/`: `smoke.js` 47/47, `density.js` 47/47 (the old "Plan in two columns at 1024 px" check now checks that Plan, CC Split and Hangout are one full-width column), `csp.js` 92/92, `v46.js` 99/99. Zero CSP violations and zero JS errors. Run smoke with `VER=v47`. Run `csp.js` without `APPJS` pointing at the minified file (it reads handler names from the readable `app/app.js`).
Screenshots: `_visual/v47-before/`, `_visual/v47-after/` (390, 768, 1280 px; compact, comfortable, spacious; dark), side-by-side pairs in `_visual/v47-compare/`. The script is `_visual/v47shots.js`.

## Building
Same as v46: edit `app/`, then `python3 make/make_min.py`. Do not run `make/make_app.py`. `v46-snapshot/` is the untouched v46 source.

---

# Earlier: v46


v46 = v45 plus two features you picked, **Bill reminders** and **Recurring entries**, and one bug fix. The deployed files are still the minified build, the security policy is unchanged (still no inline styles or scripts).

## v46 in one minute

1. Upload the contents of `gibsxpenses-v46.zip` to the root of the `gilbert-expenses` repo, replacing `index.html`, `sw.js`, `app.css`, `app.js`, `app-early.js` and `fonts/`. Keep your icons and `manifest.json`.
2. No database change is needed. The new settings and rules sync through the same encrypted cloud copy as everything else.
3. Open the app, tap the "Update ready" bar (or close and reopen it twice). The cache is now `gilbert-expenses-v46`.

## What's new

### Bill reminders (Settings → 🔔 Bill reminders)
- A card at the top of the app lists bills that are **overdue, due today, or due within N days**: bills on the checklist, subscriptions, installments and PayLater. Default: **2 days**. Choose today-only, 1, 2, 3, 5 or 7 days, or switch reminders off. (The v45 card always looked 5 days ahead; it now follows this setting.)
- Tap a bill to **tick it paid**, exactly as on the Plan tab's checklist (the same tick, with the same ledger logging, as there). Tap **↗** to jump to that bill on the checklist. A bill already ticked this month never shows.
- ✕ hides the listed bills **until tomorrow**. A different bill that comes due later the same day still shows.
- A red **count badge on the Plan tab**, and on the **app icon** where the phone allows it (Android Chrome installed app, Windows/Mac installed app, iOS 16.4+ Home Screen app).
- **Phone notifications are opt-in.** Settings has a button, "Turn on notifications"; nothing is ever asked automatically. Once on, when you open the app or come back to it you get one notice listing what is due, at most **once per bill per day**, and never for a bill you dismissed. It is a local notification: there is no push server, so **nothing can ring while the app is closed**. On iPhone this only works if the app is added to the Home Screen (iOS 16.4 or newer).
- The assistant can answer "what's due?" (existing tool) and now also "what's recurring?" (new read-only tool `recurring_rules`).

### Recurring entries (Plan tab → Spending ledger → 🔁 Recurring entries)
- Press **Manage / add recurring entries**, or type a spend in the ledger form and press **🔁 Repeat this** to start from it. Each rule has a name, amount, **expense or income** (rent, salary, allowance...), and a schedule:
  - every month on day X (29, 30 or 31 use the **last day** of shorter months: Jan 31 → Feb 28/29),
  - twice a month (15th and last day, the usual payday),
  - every 2 weeks,
  - every week.
- When you **open the app or come back to it**, anything that came due since last time is added to the ledger: missed days are **caught up** (up to about 13 months back), and each date is added **only once**. You get a toast like "🔁 Added 2 recurring entries". Posted rows carry a **🔁 auto** marker.
- The manage screen lists every rule with its next dates, and lets you **edit, pause/resume or delete** it. Editing or resuming applies **from today on** (nothing is back-filled). Deleting a rule keeps the rows it already added. If you delete a posted row, it is **not** added again.
- **Income** rows (salary, allowance) show in green in the ledger, but are **never counted as spending**, like transfers. They do not change your balances or Net Summary.
- If you add a recurring *expense* with the same name as a bill already on your checklist, the form warns you: ticking that bill also logs it, so it would be counted twice.
- Two devices on the same sync code: each occurrence has a fixed id (`rule@date`). A ledger never holds the same id twice, the catch-up waits for the "newer data in the cloud?" check before posting, and restoring/syncing cloud data also removes any duplicate id.

### Bug fix (existing since before v45)
**Ticked bills were un-ticked every time the app was reloaded.** The checklist was reset at start-up before the saved ticks were read. That would also have made reminders nag about bills you had already paid. Ticks now survive a reload.

## New storage keys
- `va_recurring`: the rules and each rule's "handled through" date (backed up, exported, synced, per profile).
- `va_reminder_prefs`: reminders on/off and days ahead (backed up, synced, per profile).
- `va_rem_local`: this device's notification opt-in and today's dismissed/notified bills (not synced).

## Limits
- Reminders and recurring entries run **when the app is opened or brought to the foreground**. Nothing runs while it is closed, so a payday is logged the next time you open the app (dated correctly).
- Notifications need your permission, are local only, and need the app on the Home Screen on iPhone (16.4+). Some browsers don't show them to a tab that is already in front of you; the card and badge always work.
- The icon badge is only set by browsers that support it. The Plan-tab badge always shows.
- Recurring entries do not move account balances (like a ticked bill with "never move balance"). The optional "Paid from" account is a label only.

## Tests (v46)
- `_smoketest/v46.js`: **99** checks (month-end dates, catch-up after 3 missed months, no duplicates on reopen, dedupe after sync, reminder window, dismissal, notifications, manage screen, AI tool, tap targets in all three densities, zero CSP violations, zero JS errors). Plus the earlier suites: `smoke.js` 47, `density.js` 45, `csp.js` 92. Run on both `app/` and `app-min/`.
- Run: `cd _smoketest && python3 -m http.server 8765 --directory ../app & BASE=http://localhost:8765/ node v46.js` (use `app-min/` and port 8766 for the minified build).
- Screenshots: `_visual/v46/` (390px and 1280px, dark, light, AMOLED; compact and spacious samples).

## Building
`app/` is now the readable source. v46 was applied on top of the untouched v45 copy (`v45-snapshot/`) by `make/v46/apply_v46.py` (the changes are written as patches, so they can be read there). Minify with `python3 make/make_min.py`. Do **not** run `make/make_app.py` any more: it rebuilds v45 from the single-file source and would drop v46. On every release, bump `CACHE` in `sw.js` **and** the `?v46` query in `index.html` and `sw.js` together.

---

# Earlier: v45

## v45 notes (still valid)

v45 = v44 (already live) plus: **no inline styles at all**, so the Content-Security-Policy no longer needs `style-src-attr 'unsafe-inline'`, and the deployed files are the **minified** build. Nothing looks or works differently.

## v45 in one minute

1. Upload the contents of `gibsxpenses-v45.zip` to the root of the `gilbert-expenses` repo, replacing `index.html`, `sw.js`, `app.css`, `app.js`, `app-early.js` and `fonts/`. Keep your icons and `manifest.json`.
2. No database change is needed for v45.
3. Open the app, tap the "Update ready" bar (or close and reopen it twice). The cache is now `gilbert-expenses-v45`.

The minified files in the zip are built from the readable source in `app/` (`python3 make/make_app.py && python3 make/make_min.py`). Edit `app/` (or better, the build inputs), never the minified copy.

The rest of this file is the v44 guide, updated where v45 changed something.

---

## What to upload

Deploy **one** of these folders to your GitHub Pages repo, replacing the old `index.html` and `sw.js`:

- `app/`: readable source (recommended, so you can keep editing it)
  - `index.html`, `app-early.js`, `app.css`, `app.js`, `sw.js`, `fonts/` (self-hosted Google Fonts, SIL OFL)
- `app-min/`: the same files minified (about 154 KB gzipped for app.js instead of 271 KB). It passed the same tests as `app/` (47 general, 45 density/layout, 85 CSP/behaviour). Edit `app/` and re-minify; don't edit the minified copy.

**Keep your existing `manifest.json`, `favicon-32.png`, `favicon-16.png` and `apple-touch-icon.png`** in the same folder. They weren't among the files I received, so they aren't included here.

`sw.js` at the top level of this folder (with `sw.diff`) is only for the old single-file build. If you deploy `app/` or `app-min/`, use the `sw.js` inside that folder.

## Order of operations

The new app and the database change go out **together**. The old app talks to the table directly, which the SQL blocks. The new app only uses the new functions.

### 1. Back up the Supabase table first

In Supabase, open the **SQL editor** and run:

```sql
create table public.user_data_backup_v42 as table public.user_data;
select count(*) from public.user_data_backup_v42;   -- should match user_data
```

Also export a backup file from the app (Settings → Export) on your main device.

### 2. Run the lockdown SQL

Open `supabase-lockdown.sql`, paste the whole file into the SQL editor and run it. It:

- checks that `public.user_data` with `user_id` and `payload` exists, and stops if it doesn't;
- adds an `updated_at` column (existing rows get the current time);
- turns on row-level security with no policies, removes every existing policy, and revokes table access from `anon` and `authenticated`;
- creates `get_backup(p_id)` and `put_backup(p_id, p_payload, p_expected_updated_at)`. `put_backup` only writes if nobody else wrote since you last read, which stops two devices silently overwriting each other. `p_id` must be a 64-character hex id.

Quick check, in the same editor:

```sql
select public.get_backup(repeat('0', 64));   -- null
set role anon; select count(*) from public.user_data;   -- permission denied (good)
reset role;
```

### 3. Deploy the new files right away

Push `app/` (or `app-min/`) plus your icons and manifest. Open the app, and when the "Update ready" bar appears, tap it.

### 4. Test with two devices

1. On device A: Settings → Sync → **Upload**. It should say "✓ Uploaded to cloud."
2. On device B (updated to v44): make a change and wait a few seconds for the auto-upload.
3. On device A: change something **without** reloading, then tap Upload. You should get the "cloud has newer data" prompt, not a silent overwrite.
4. Choose OK (load cloud) and check B's change is there.

Devices still running the old version can't sync until they update. Their own data is safe, and they just log a failed upload. Open the app on each device and tap the update bar.

## The Content-Security-Policy

```
default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://generativelanguage.googleapis.com https://api.anthropic.com https://ghbgxmtdlinjsfifuxyy.supabase.co https://open.er-api.com https://api.frankfurter.app https://cdn.jsdelivr.net https://api.allorigins.win https://corsproxy.io; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'
```

What it means:

- Only scripts from your own site run: no inline scripts, no `eval`/`new Function`, no inline event handlers.
- Styles come only from `app.css` / `fonts.css`. **v45:** there is no exception any more. The 1,184 `style="…"` attributes (724 in `index.html`, 460 in the HTML that `app.js` builds) are gone, so an injected `style` attribute is ignored and reported. How they were replaced (`make/e8_styles.js`):
  - Fixed styles became rules at the end of `app.css`: `[data-st=s12]…{…}`, one per distinct style string (446 rules). Each rule carries a `:not(#\#)` chain so it outranks every other selector, exactly like an inline style did.
  - Styles the code later reads or resets through `el.style` (show/hide `display`, `opacity`, `font-size`) and every value computed at render time (bar widths, data colours) are written as `data-sd="d5"` (+ `data-sv="value|value"`) and turned into real inline styles by a small hydrator in `app-early.js`, through CSSOM, which the CSP allows. It can only set the property names in its build-time table.
  - `${cond ? 'display:none;' : ''}` style fragments became the same ternary choosing between two attribute sets.
  - **If you edit the app:** don't write `style="…"` in markup or template strings (the browser will drop it). Add a class to `app.css`, or set `el.style.x = …` from JavaScript after inserting the element.
- The app can only call: its own site, Gemini, Anthropic, your Supabase project, the three JSON exchange-rate APIs (`open.er-api.com`, `api.frankfurter.app`, `cdn.jsdelivr.net`) and the two proxies (`api.allorigins.win`, `corsproxy.io`). There's no web-search endpoint in the app, so none is listed.
- Fonts, workers and the manifest must be local; images may be local, `data:` or `blob:`; no `<base>`, no form posts, no plugins.
- It's a `<meta>` policy, because GitHub Pages can't send headers. A meta policy can't set `frame-ancestors`, so it doesn't stop your site being framed.
- To switch the policy off without rolling anything else back: delete the `<meta http-equiv="Content-Security-Policy" …>` line from `index.html`, bump `CACHE` in `sw.js`, and redeploy.
- If something stops working after deploy, open the browser console: a blocked request or script is reported there as "violates the following Content Security Policy directive", with the directive name.

## Rollback

1. Re-deploy the previous `index.html` and `sw.js`, and bump the old sw.js `CACHE` to a new name such as `gilbert-expenses-v42b` so devices pick it up.
2. In the SQL editor, restore direct access the way it was. **This reopens the table to anyone with the publishable key**, as it was before:

```sql
begin;
drop function if exists public.put_backup(text, text, timestamptz);
drop function if exists public.get_backup(text);
alter table public.user_data disable row level security;
grant select, insert, update, delete on public.user_data to anon, authenticated;
commit;
notify pgrst, 'reload schema';
```

3. If data was damaged: `truncate public.user_data; insert into public.user_data (user_id, payload) select user_id, payload from public.user_data_backup_v42;` (add any other columns your table has to both lists).

## Optional cleanup, a few weeks later

**Status on 10 Dec 2026 (checked read-only, nothing deleted):** `public.user_data` has **1 row**, a valid 64-hex id written by v44 at 12:43 PM CT. It is your **live data, and it is still plaintext**: the device that uploads has an old sync setup with no encryption key (Settings → Sync shows "⚠ Not encrypted yet"). `public.user_data_backup_20261210` has 1 row with the same id (taken before the lockdown). There is nothing old to delete, so the SQL below must **not** be run now.

To finish the encryption: on your main device, open Settings → Sync, tap **Turn off**, then turn it on again with the **same sync code**, and choose to keep this device's data when asked. The app then uploads your data **encrypted**. Depending on which id the current row uses, it either overwrites the same row (nothing left to clean up) or writes a new row and leaves the old plaintext one behind. Do the same on your other devices. Then check, and delete only a plaintext row that has an encrypted replacement:

```sql
-- every row: id prefix, last write, encrypted? (enc = 1 or 2)
select left(user_id,8) id8, updated_at, (payload::jsonb->>'enc') enc from public.user_data order by updated_at;
-- deletes plaintext rows ONLY if an encrypted row exists (the backup table keeps a copy)
-- delete from public.user_data where not (payload::jsonb ? 'enc')
--   and exists (select 1 from public.user_data e where e.payload::jsonb ? 'enc');
```

Older note from v44:

```sql
-- every row got the migration time; rows still at that time were never re-uploaded
select user_id, updated_at, left(payload::text, 40) from public.user_data order by updated_at;
-- after checking, delete the stale ones:
-- delete from public.user_data where updated_at < '<a date after you migrated all devices>';
```

The app now re-uploads a plaintext cloud copy encrypted after you pull it. A legacy-id row is left behind under its old id, though, so this cleanup is the only way to remove it.

## What's new in the app (summary)

- **Sync:** uses the RPC functions, has a 15 s timeout, gives clear error messages, writes conditionally (no two-device race), and re-encrypts old plaintext copies.
- **Network:** every request (exchange rates, sync, AI) goes through one timeout helper. AI requests get 60 s, and the error says which service timed out. The JSON exchange-rate sources are tried before the proxy scrapers.
- **Backups:** a reminder banner appears when the last export file is more than 7 days old (or you've never exported, 7 days after first using v43). It shows immediately when the 5 MB local storage bucket is 85% full or a save fails for lack of space. "Later" snoozes it for a day.
- **Storage:** the "storage full" warning only shows for real quota errors. The chat summary also lives in IndexedDB, next to the QR images and chat log that were already moved there.
- **Numbers:** a comma is a thousands separator only when exactly 3 digits follow ("12,500" → 12500). "12,5" now reads as 12.5 instead of 125.
- **Accessibility:** pinch-zoom works again, form fields use a 16 px font (so iOS doesn't zoom in), and icon-only buttons get a label from their tooltip.
- **Content-Security-Policy (v44):** `index.html` carries a strict policy in a `<meta>` tag (below). To make that possible, **every** inline `onclick/oninput/onchange/onkeydown/onblur` is gone: 152 in the markup were converted in v43, and in v44 the remaining 68 in the markup and 163 in the JavaScript-built HTML. Buttons and fields now carry `data-action="functionName"` (click) or `data-oninput` / `data-onchange` / `data-onkeydown` / `data-onblur`, with JSON arguments in `data-args`, and one delegator in `app.js` runs them. It only runs names on a build-time allow-list (`__ACTIONS`), so injected markup can't call arbitrary functions. Handlers that were more than a single call (for example `x[i].amt=this.value; save()`) became small named functions `__h1…__hN` at the end of `app.js`. The print sheet's CSS is now applied from script, not an inline `<style>`.
- **If you edit the app:** don't write `onclick="..."` in markup or template strings (it will be blocked). Use `data-action="myFunction"`, or in a template literal `${dA('myFunction', [id, 'text'])}` (and `dA('fn', [args], 'input')` for other events). `myFunction` must be a top-level function; the build adds it to the allow-list. If you add a new outside service, add its origin to `connect-src` in `make/e7_csp.py` and rebuild, or the browser will block the call. The same applies if you ever change the Supabase project URL.
- **Headers:** the top bar slides away when you scroll down and comes back as soon as you scroll up. On desktop the tab and exchange-rate bar slide away with it. The mobile bottom tabs and table column headers stay put (v44 fixes a bug from v43 where the bottom tab bar was pulled out of place on phones). The headers always show near the top of the page, never hide while you're using a control in them, and switch instantly if "reduce motion" is on. A button that just kept focus after you tapped it (for example ⚙️ after closing Settings) no longer holds the header in place; typing in a header field or keyboard focus still does.
- **Display density (Settings → Appearance):** Compact / Comfortable / Spacious. Comfortable is the default and looks exactly like v42. The choice is saved on this device only (`va_density`), so it doesn't sync. It's applied by `app-early.js` before the page draws, so there's no flash. On touch screens every button, field and tab keeps a tap area of at least 44px in every density. Compact makes the tap area bigger than the visible button, not the button smaller.
- **Wider screens:** from 600px the small inner two-column grids stay two-column. From 900px the page goes up to 1240px wide (1400px from 1400px), and the Plan, CC Split and Hangout pages lay their sections out in two columns. Sections holding a table or chart span the full width.
- **AI keys:** a warning that keys are stored unencrypted on the device, a renamed "Forget key" button, and "Forget all AI keys".
- **AI assistant:**
  - It can call local tools: spending totals, transaction search, month summary, bills due soon, savings goals, net worth, money owed, insights, currency conversion, any app section in detail, and remembering a preference. Your device computes the numbers; the model only decides what to look up. Up to 5 tool rounds per question.
  - It gets a compact summary instead of the full data dump. A checkbox brings back the old full snapshot.
  - It has a new system prompt, plus an "About me / instructions" field.
  - A model picker offers a fast and a stronger option per provider, with an option to use the stronger one for photos and statements.
  - Memories need your confirmation, and you can see and delete them in Settings.
  - After about 20 messages, older chat turns are summarized (one extra request).
- **Insights:** chat commands `recap`, `alerts` and `forecast`. Last month's recap appears automatically on your first open of a new month. You get one alert per category per month when a category runs a set % above its 3-month average. All of this is computed on the device; with a key set, the AI only rewords it, and its wording is dropped if any peso figure doesn't match.

## How this was checked, and how to rebuild

- `supabase-lockdown.sql` was run twice (it's safe to re-run) on a throwaway local PostgreSQL 17, once with a `text` payload column and once with `jsonb`. It covered: reading a row, a missing row, inserting, a stale write being refused, the correct write, an empty `p_id` being refused when the row exists, a bad id being rejected, and direct table access by `anon` being refused. It has **not** been run against your real Supabase project.
- Headless Chrome tests, all against a local server with every outside request blocked or mocked (AI and Supabase are never contacted). All of them listen for `securitypolicyviolation` events and CSP/console errors; any one fails the run. Results are in `_smoketest/*-results.txt`.
  - **v45 results** (both `app/` and `app-min/`): `smoke.js` 47/47, `density.js` 45/45, `csp.js` 92/92 (7 new style checks: no `style-src-attr`/`unsafe-inline` in the policy, an injected `style` attribute is really blocked, zero `style=` in the files, nothing left un-hydrated, hidden rows keep a real inline `display`, Escape still closes Settings). Screenshot comparison v44 vs v45: 119 + 6 screenshots (390/768/1280px, all tabs, Settings/Chat/QR, three densities, dark/light/AMOLED), no visible difference; zero CSP violations. Run any suite with `BASE=http://127.0.0.1:PORT/ node smoke.js`.
- `smoke.js`: 47/47 on both `app/` and `app-min/`. Tabs, chat (tool calling on both providers, memory cards, escaping), sync RPC, timeouts, service worker, hide-on-scroll.
  - `density.js`: 45/45 on both. Density at 375px (touch) and 1024px; the bottom tab bar stays fixed to the bottom at 375px; tap targets ≥44px; Plan is two columns at 1024px; header offsets after a live density change. Screenshots in `screens/`.
  - `csp.js`: 85/85 on both. The policy is really enforced (an inline handler and string-to-code are blocked); zero inline handlers; per-tab functional checks (Expenses, CC Split, Hangout, Plan, Tracker, Settings, AI key, chat confirm card, print sheet); a sweep that resolves every `data-*` handler in the live DOM of all five tabs and fires 100+ controls; hide-on-scroll in all three densities; mobile taps at 375px.
  - Run: `cd _smoketest && python3 -m http.server 8765 --directory ../app & node smoke.js; node density.js; node csp.js` (for `app-min/` use port 8766, edit BASE, or `BASE=http://localhost:8766/ node csp.js`).
- Rebuild `app/` from the single-file source: `python3 make/make_app.py`. The edits are in `make/e*.py`, and the new code is in `make/modules/*.js`. Then re-minify with `python3 make/make_min.py`. The inline-handler conversion is `make/e6_inline.py`; the policy text is `make/e7_csp.py`.
- On every release, bump `CACHE` in sw.js **and** the `?v45` query (VER in make_app.py) together.
