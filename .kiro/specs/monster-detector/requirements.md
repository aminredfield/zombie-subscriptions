# Requirements — Monster Detector

## Overview

Pure-function pipeline that takes `Transaction[]` from the parser and returns `RecurringCharge[]` — the detection layer for Zombie Subscriptions. No UI, no stores, no network, no console logging of transaction data.

---

## FR-1 — Pre-processing

**BEFORE** grouping, the detector SHALL:

1. **Merge pending/posted pairs**: if a transaction with `pending === true` has a matching posted transaction (near-identical `normalisedDescriptor`, same absolute `amount`, within 5 calendar days), keep the posted row and discard the pending one. If no match is found, keep the pending row.

2. **Drop reversal pairs**: if two transactions share the same `normalisedDescriptor`, have equal absolute amounts, opposite signs, and fall within 2 calendar days of each other, discard both.

3. **Keep refunds as credits**: transactions with `refund === true` are NOT dropped. Refund words (`refund`, `reversal`, `return`, `credit`, `возврат`) are stripped from the refund's `normalisedDescriptor` before matching. The refund is attached to the group with the same merchant and currency whose latest charge on or before the refund date is the closest. A refund with no earlier charge stays unattached. Refunds do not affect `annualCost`.

4. **Total order**: before any other step, rows are sorted into a total order (date, amount, descriptors, currency, source line, …) so that the result never depends on input row order.

**SHALL** only process money-out transactions (negative `amount`) for recurring detection; positive-amount rows that are not refunds are ignored.

---

## FR-2 — Grouping

**SHALL** group transactions by `(normalisedDescriptor, currency)` pair.

**WHEN** a single descriptor produces charges at two distinct cadences (e.g. the 15th and 28th of every month), **SHALL** split them into separate series rather than mixing them into one group with irregular gaps.

**Series split rule**: within one `(descriptor, currency)` group, each charge extends the series it fits best, or starts a new one.

- A series commits to an interval through one gap inside that interval's band (1×).
- Once committed, a gap of **2× or 3×** the band (a missed charge or two) also continues the same series. Example: monthly VEXA PLAY on Jan 15, Feb 15, Apr 15, May 15, Jun 15 is ONE series.
- An uncommitted series never accepts a multiple, so quarterly (~91 days) charges are not read as "monthly with two missed months".
- A gap of more than 3× ends the series.

**Double charge**: a row with the same date and amount as an earlier row of the same descriptor never starts a series. It is attached to the series holding the first row, so both rows stay visible in `transactions`. It does not change `latestAmount` or `annualCost`.

**SHALL** only form a `RecurringCharge` from a sub-group that has at least 2 charges AND whose majority of consecutive gaps fall within one of the recognised interval bands:

| Label | Day-gap range |
|---|---|
| `weekly` | 5–9 days |
| `monthly` | 28–33 days |
| `yearly` | 355–375 days |

Quarterly (~91 days) and semi-annual (~183 days) gaps **SHALL NOT** be misclassified as `monthly` or `yearly`.

---

## FR-3 — RecurringCharge shape

Each `RecurringCharge` SHALL contain:

```ts
{
  id: string;               // stable, deterministic (hash of descriptor+currency+interval+series-index)
  merchant: string;         // normalisedDescriptor
  interval: 'weekly' | 'monthly' | 'yearly';
  transactions: Transaction[];   // sorted ascending by date
  latestAmount: number;     // amount of the most recent transaction (negative integer minor units)
  currency: string;
  annualCost: number;       // |latestAmount| × annualFactor (52 / 12 / 1); positive integer
  monsters: Monster[];      // zero or more; Zombie not set here
  amountNote?: string;      // set when card-currency wobble detected but no originalAmount
  relatedRefunds: Transaction[];
  doppelgangerIds?: string[];  // ids of overlapping sibling groups
}
```

**Output order**: `detectAll` returns groups sorted by `annualCost` descending, then `id` ascending. The same rows in any order give the same ids in the same order.

`annualFactor`: weekly → 52, monthly → 12, yearly → 1.

`id` derivation: stable hash of `${merchant}|${currency}|${interval}|${seriesIndex}` where `seriesIndex` is the 0-based index of this sub-series among all sub-series for the same descriptor+currency sorted by their earliest transaction date.

---

## FR-4 — Vampire detection

**WHEN** `hasOriginalCurrency` is true for the transaction set (at least one transaction in the whole parsed batch has a non-empty `originalCurrency`):

- Use `originalAmount` / `originalCurrency` per transaction. A row with empty `originalCurrency` in a multi-currency file was not converted; treat its `amount` and `currency` as the original.
- Compare amounts within the group in the original currency.
- Mark a group as Vampire **IF**: at least 3 charges, the amount rose above the first price, and **after the first rise no later charge is at or below the first price**. A flip-flop such as 7.99, 9.99, 7.99, 9.99 is NOT a Vampire.
- Record: `from` (first amount), `to` (**latest** amount, not the highest), `percent` (from → to, rounded to 1 decimal), `startDate` (first charge), `endDate` (latest charge).

**WHEN** `hasOriginalCurrency` is false (no transaction in the batch has `originalCurrency`):

- **NEVER** mark Vampire. Set `amountNote = "Amount changed — may be currency conversion"` on any group where the card-currency amount changed across charges.

---

## FR-5 — Doppelganger detection

A group is a Doppelganger **IF**:

1. Another group of the same service is **active in the same period** (the date spans `first..last` of the two groups overlap). "Same service" means the same `normalisedDescriptor`, or two descriptors mapped to one service in the bundled known-merchant map (fictional brands only), **OR**
2. The group holds two or more charges from the merchant on the same calendar day for the same amount (double charge). Both rows stay in `transactions`.

A series that ends before another series of the same merchant starts (cancel, then resubscribe) is NOT a Doppelganger. A missed charge inside a series does not split the series (see FR-2), so it cannot create a Doppelganger.

Linked groups reference each other via `doppelgangerIds: string[]` (sorted ids; empty when only a double charge applies). A double charge also records `doubleChargeDates: string[]` on the Doppelganger monster.

---

## FR-6 — Ghost detection

The rule is applied to the **raw** descriptors of the group, before normalisation strips reference digits. A raw descriptor is unreadable when it:

- contains fewer than 3 letters, **OR**
- is mostly digits or symbols (non-letter, non-space characters outnumber letters), **OR**
- is only a processor prefix (the normalised name is empty).

A group is a Ghost when **every** distinct raw descriptor in it is unreadable. There is no short-name shortcut: `"PMT 009182"` (3 letters, 6 digits) is a Ghost, `"VEX"` is not.

A readable but unfamiliar name is **NOT** a Ghost. A merchant found in the known-merchant map is **NEVER** a Ghost.

Ghost wording: `"Unknown recurring charge — check it."` — never the word "fraud".

---

## FR-7 — Zombie and Trap

**Zombie**: never detected from data. Every `RecurringCharge` starts with no Zombie monster; the UI sets it after the user answers the interrogation.

**Trap**: not detected from the statement. Provide:

- `createTrap(params)` — validated factory for a user-entered Trap.
- `extractTrialFromEmail(text)` — suggests field values from a pasted signup email string; returns partial fields for the user to confirm, never asserts a trial date.

---

## FR-8 — Pure functions and privacy

**SHALL NOT** call `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, or `navigator.sendBeacon`.  
**SHALL NOT** write to `localStorage`, `sessionStorage`, or `IndexedDB`.  
**SHALL NOT** log transaction content via `console`.  
**SHALL** be deterministic: same input (regardless of row order) → same output, in the same order.  
**SHALL NOT** mutate its inputs. Every stage builds new objects (tests run `detectAll` on deeply frozen rows).

---

## Property-based test requirements

| Test | Property |
|---|---|
| PBT-D1 | Shuffling input rows does not change group ids, monsters, or annual costs; the ids come back in the same order; output is sorted by annualCost descending, then id |
| PBT-D5 | Removing one charge from inside a monthly series never creates a Doppelganger and never splits the series |
| PBT-D2 | Shifting each date ±≤2 days (keeping gaps inside the same interval band) does not change group membership |
| PBT-D3 | Changing only the card-currency `amount` while `originalAmount` stays the same never creates a Vampire |
| PBT-D4 | Adding unrelated one-off transactions does not change the existing groups |

---

## Demo fixture requirements

`src/fixtures/demo-statement.SYNTHETIC.csv` SHALL be updated to include:

- `OriginalAmount` and `OriginalCurrency` columns (empty for domestic USD rows).
- **HAUNT & STREAM**: `originalAmount` matches the USD amount (7.99 → 9.99 rise) → real Vampire.
- **SPECTER ABROAD** (new fictional merchant): monthly charge whose card amount varies slightly due to FX conversion but `originalAmount` is constant → NOT a Vampire, carries `amountNote`.
- **GRIMBYTE CLOUD**: 15th and 28th monthly series → Doppelganger (two groups, same merchant).
- **PMT 009182**: Ghost (unreadable descriptor).
- One PENDING/posted pair (same merchant, within 5 days).
- One reversal pair (same merchant, within 2 days, opposite sign).
- One quarterly charge (must NOT be classified as a recurring group).
