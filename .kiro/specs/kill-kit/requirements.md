# Requirements — Kill Kit

## Overview

Fills the marked `KillKitSlot` from hunt-ui: per-monster cancel help, letters, the Trap monster with an `.ics` reminder, and a downloadable end-of-hunt report. It also fixes six UI issues found in the hunt-ui review.

Everything stays in the tab: no network, no storage. A file leaves the tab only when the user presses a download button. Parser and detection behaviour do not change, except `createTrap` (stated in KK-5).

---

## Kill kit

**KK-1 Cancel recipe.**
1. A static, typed map in `src/killkit/recipes.ts`, keyed by normalised merchant, gives each recipe a cancel URL, numbered steps and friction traps. A friction trap is one of: retention discount offered, phone-only cancellation, cancel before the renewal date.
2. Every fictional demo brand has a recipe. Recipe URLs use the reserved `.example` domain over https.
3. The cancel link opens in a new tab with `rel="noopener noreferrer"`.
4. An unknown merchant gets a generic recipe: the service's account settings on its website, the subscriptions settings of the phone's app store, or asking the bank to stop the payment.
5. No real brand or store name appears in recipes or UI.

**KK-2 Per monster type.**
1. Ghost (salt): "find out who is charging you" steps come before any cancel step: search email and app receipts for the amount and date, ask the bank who the merchant is.
2. Doppelganger (mirror): says which series is being killed (by billing day) and that the twin stays. A double charge says which date was billed twice and suggests asking for a refund of the extra charge.
3. Vampire (stake): the price rise is mentioned in the letter.

**KK-3 Cancellation letter.**
1. Plain text built from a template: service name, today's date, an optional user name, an optional last 4 card digits.
2. The last 4 digits are validated (exactly 4 digits or empty). Name and digits are never stored and never put in the URL.
3. "Copy" puts the text on the clipboard and shows a visible "Copied". When the clipboard is unavailable a message says so and points to manual copy and to the download.
4. "Download" saves a `.txt`.

**KK-4 Dispute template.**
Plain text for charges taken after cancelling. No law citations and no promise of a result. Same copy and download.

---

## Trap

**KK-5 Adding a trap.**
1. "Add a trap" on the graveyard opens a form: service, trial end date, price, currency, then monthly or yearly.
2. "Paste a signup email" calls `extractTrialFromEmail` and pre-fills the form. The user confirms; nothing is saved until "Add".
3. `createTrap` takes the interval and rejects a trial end date that is in the past (today is allowed). It also rejects dates that do not exist. Each error names its field.

**KK-6 The Trap monster.**
1. A trap appears in the graveyard as its own monster with a countdown such as "Converts to paid in 5 days".
2. Its weapon is the key. The Kill view offers an `.ics` reminder 2 days before the trial ends.
3. The `.ics` follows RFC 5545: CRLF line endings; `VCALENDAR` with `VERSION` and `PRODID`; a `VEVENT` with `UID`, `DTSTAMP`, all-day `DTSTART;VALUE=DATE`, `SUMMARY` and a `VALARM`; commas, semicolons, backslashes and newlines escaped; lines folded at 75 octets.
4. "I cancelled it" on a trap adds its annual cost (price × 12 for monthly, × 1 for yearly) to Saved per year.
5. The trap comes from user input only. Nothing is inferred from the statement.

---

## Report

**KK-7** The end-of-hunt screen has "Download report": a `.txt` with killed, tamed, still haunting and saved per year per currency. It contains no statement rows: no raw descriptors, no transaction dates or amounts.

---

## UI fixes

- **KK-8** Graves with the same name show the billing day ("billed on the 15th"), in the visible text and therefore the accessible name.
- **KK-9** A Ghost grave, its dossier title and its Kill view show the raw descriptor ("PMT 009182"), not the normalised "Pmt".
- **KK-10** A Ghost asks "Do you recognise this charge?" (Yes = I know it and still use it → tamed; No → Zombie).
- **KK-11** After "No" the panel heading becomes the Zombie state ("It is a Zombie now").
- **KK-12** The Vampire price chart fills the card width and keeps readable text at 375 px.

---

## Tests

- Unit: recipe lookup and generic fallback, every recipe URL, letter and dispute builders, last-4 validation, `createTrap` interval and past dates, the `.ics` builder (structure, CRLF, escaping, folding, alarm), report text, billing day and countdown helpers.
- Component: kit sections, copy states, trap form.
- Playwright: Kill → copy letter → "Copied"; download the letter and check it; add a trap from a pasted email → countdown → download the `.ics` and check `DTSTART` and `VALARM`; kill a Ghost and a Doppelganger; download the report. The CSP-violation, console-error and axe guards cover every new screen.

## Out of scope

Real brand recipes, law citations, sending email, calendar sync, persistence.
