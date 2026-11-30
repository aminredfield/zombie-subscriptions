# Product — Zombie Subscriptions

Hackathon category: **Costume Contest**.

A Halloween-themed browser app that lets anyone find and kill money leaks in their card statements. Everything runs locally; no data ever leaves the device.

---

## Core flow

1. User drops a bank statement CSV (or loads the haunted demo).
2. The app parses it in-browser and classifies each recurring charge into one or more monster types.
3. The user hunts monsters, answers "Do you still use it?", and kills the ones they don't.
4. The session ends with a "Saved per year" summary and a downloadable report.

---

## Monster types

| Monster | Weapon | Definition | Edge cases |
|---|---|---|---|
| **Zombie** | 🥈 Silver | A recurring charge the user marks "not using". | Bank statements carry no usage signal — never infer usage from data. |
| **Vampire** | 🪦 Stake | The same recurring charge has crept up in price across months, in the **original transaction currency**. | If the statement only carries card-currency amounts, show "Amount changed — may be currency conversion" and do **not** classify it as a Vampire. |
| **Doppelganger** | 🪞 Mirror | Duplicate subscriptions — same service charged more than once. | |
| **Ghost** | 🧂 Salt | A recurring charge whose merchant descriptor cannot be decoded. | Wording: "Unknown recurring charge — check it." Never claim fraud. |
| **Trap** | 🗝️ Key | A free trial about to convert to paid. | Source is a pasted signup email or manual entry — **never** inferred from the statement. Exported as an `.ics` reminder. |

A charge can carry more than one monster type (e.g. a Ghost that is also a Vampire).

---

## Kill kit (per monster)

- Cancel recipe: deep-link or URL, numbered steps, known friction traps.
- Cancellation letter template (plain text, user fills placeholders).
- Dispute template (plain text).
- "I cancelled it" → monster turns to dust, Saved counter increments.

**Saved per year** counts only killed monsters, annualised by interval: weekly × 52, monthly × 12, yearly × 1. Tamed monsters (answered "Yes, I still use it") are never counted.

---

## Experience narrative

- **Setting**: a night graveyard.
- **Parsing animation**: a hound with a lantern walks the rows of graves while the CSV is processed. This IS the progress indicator — no separate progress bar.
- Each recurring charge **rises from its own grave** as a monster.
- Clicking a monster opens its **dossier**: why it was classified this way, every charge with dates, a price chart for Vampires.
- **Interrogation**: "Do you still use it?" — Yes tames the monster, No turns it into a Zombie with a Kill button.
- **Kill**: opens the weapon that fits the monster type, plus the kill kit.
- **End of hunt**: summary report.

---

## Demo

A "Try the haunted demo statement" button loads a **synthetic** CSV. All brands in the demo are fictional. The button must be visually prominent on the landing state.

---

## Accessibility & design constraints

- Spooky design serves function; it never hurts clarity.
- WCAG AA contrast on all text and interactive elements.
- Full keyboard navigation; meaningful focus order.
- Screen-reader labels on all icons, animations, and canvas elements.
- `prefers-reduced-motion`: replace all animated transitions with instant state changes; the hound animation becomes a static illustration.
- Minimum usable at 375 px viewport width (phone).

---

## Out of scope (this hackathon)

- Browser extension
- Public index of hard-to-cancel services
- PDF statement support
- Persistence between sessions
- Legal citations in cancellation letters
