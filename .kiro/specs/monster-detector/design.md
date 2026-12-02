# Design — Monster Detector

## Module layout (`src/detection/`)

```
src/detection/
├── types.ts                   # RecurringCharge, Monster, Trap, all detection types
├── preprocess.ts              # mergePending, dropReversals, attachRefunds
├── groupRecurring.ts          # group → split by cadence → classify interval
├── stableId.ts                # deterministic hash for RecurringCharge ids
├── detectVampire.ts           # price-creep logic, original-currency aware
├── detectDoppelganger.ts      # same-merchant and known-merchant-map matching
├── detectGhost.ts             # unreadable-descriptor rule from statements.md
├── knownMerchants.ts          # small fictional-brand map (Doppelganger aliases)
├── trap.ts                    # createTrap + extractTrialFromEmail
├── detectAll.ts               # composes everything; main entry point
└── detection.property.test.ts # fast-check property tests
```

Unit tests sit alongside source: `preprocess.test.ts`, `groupRecurring.test.ts`, `detectVampire.test.ts`, `detectAll.test.ts`, etc.

---

## `types.ts`

```ts
export type MonsterType = 'Vampire' | 'Doppelganger' | 'Ghost';

export interface VampireInfo {
  from: number;         // first amount (minor units, original currency)
  to: number;           // LATEST amount (not the highest)
  currency: string;     // original currency
  percent: number;      // rounded to 1 decimal
  startDate: string;    // ISO date of first charge at 'from'
  endDate: string;      // ISO date of the latest charge
}

export interface Monster {
  type: MonsterType;
  vampire?: VampireInfo;
  ghostNote?: string;              // "Unknown recurring charge — check it."
  doppelgangerIds?: string[];      // ids of overlapping sibling groups (empty for a double charge only)
  doubleChargeDates?: string[];    // dates billed twice for the same amount
}

export interface RecurringCharge {
  id: string;
  merchant: string;
  interval: 'weekly' | 'monthly' | 'yearly';
  transactions: Transaction[];     // import from parser/types
  latestAmount: number;            // negative minor units
  currency: string;
  annualCost: number;              // positive minor units
  monsters: Monster[];
  amountNote?: string;
  relatedRefunds: Transaction[];
  doppelgangerIds?: string[];      // convenience shortcut for linked groups
}

export interface Trap {
  id: string;
  service: string;
  trialEndDate: string;            // ISO date
  price: number;                   // minor units
  currency: string;
}

export interface TrapSuggestion {
  service?: string;
  trialEndDate?: string;
  price?: number;
  currency?: string;
}
```

---

## `preprocess.ts`

### `compareTransactions(a, b): number`

Total order over every transaction field (date, amount, descriptors, currency, source line, original amount/currency, flags). `detectAll` sorts rows with it first, so input row order never matters.

### `mergePending(txns: Transaction[]): Transaction[]`

1. Collect all pending transactions (`t.pending === true`).
2. For each pending transaction, search the remaining transactions for a match:
   - `Math.abs(candidate.amount) === Math.abs(pending.amount)`
   - `!candidate.pending`
   - `dateDiffDays(candidate.date, pending.date) <= 5`
   - Normalised descriptor similarity: same first 8 characters after normalisation.
3. If a match is found: discard the pending row; keep the posted row.
4. If no match: keep the pending row unchanged.

### `dropReversals(txns: Transaction[]): Transaction[]`

For each pair `(a, b)` where:
- `a.normalisedDescriptor === b.normalisedDescriptor`
- `a.amount === -b.amount` (equal magnitude, opposite sign)
- `dateDiffDays(a.date, b.date) <= 2`

Discard both. Process in one pass (mark pairs, then filter).

### `separateRefunds(txns: Transaction[]): { spending: Transaction[]; refunds: Transaction[] }`

Split: `refund === true` → `refunds`; negative `amount` and not pending → `spending`.

---

## `groupRecurring.ts`

### `classifyGap(days: number): 'weekly' | 'monthly' | 'yearly' | null`

| Range | Label |
|---|---|
| 5–9 | weekly |
| 28–33 | monthly |
| 355–375 | yearly |
| anything else | null |

### `splitByCadence(sorted: Transaction[]): Transaction[][]`

Greedy clustering over date-sorted rows. Each row extends the series it fits best (lowest multiple k, then smallest gap) or starts a new series.

- An uncommitted series commits to an interval through one 1x gap (`classifyGap`).
- A committed series also accepts a gap of 2x or 3x the band (`gapMultiple`): a missed charge does not break it.
- An uncommitted series never accepts a multiple, so quarterly (~91 days) stays unclassified.
- Keeps interleaved series (15th and 28th) apart.

### `gapMultiple(days, interval): 0 | 1 | 2 | 3`

Returns k when `days` falls inside `k x` the interval's band, else 0. Weekly 2x = 10–18, monthly 2x = 56–66, 3x = 84–99, yearly 2x = 710–750.

### `groupRecurring(spending, refunds): RecurringCharge[]`

1. Sort with `compareTransactions`; group by `(normalisedDescriptor, currency)`.
2. Within a bucket, set aside rows that repeat an earlier `date|amount` (double charges).
3. `splitByCadence` on the remaining rows. Keep sub-groups with ≥ 2 rows and a dominant interval (count of 1x gaps).
4. Re-attach each double-charge row to the series that holds its twin, so both rows stay in `transactions`. `latestAmount` and `annualCost` are unaffected.
5. Build new `RecurringCharge` objects with `stableId` (series index by earliest row).
6. Attach refunds: `stripRefundWords` on the refund descriptor, then the group with the same merchant and currency whose latest charge on or before the refund date is the closest. No earlier charge → unattached.
7. Return groups sorted with `compareCharges` (`annualCost` descending, then `id`).

### `stripRefundWords(descriptor): string`

Removes `refund(ed)`, `reversal`, `return(ed)`, `credit` and `возврат` tokens, plus surrounding punctuation.

---

## `stableId.ts`

```ts
export function stableId(merchant: string, currency: string, interval: string, seriesIndex: number): string
```

Simple djb2-style hash of the concatenated string. Returns a 10-character hex string. Deterministic, no random, no Date.

---

## `detectVampire.ts`

```ts
export function detectVampire(
  charge: RecurringCharge,
  hasOriginalCurrency: boolean,
): Monster | null
```

1. If `!hasOriginalCurrency` and card amounts vary → no Vampire, return null (caller sets `amountNote`).
2. If `!hasOriginalCurrency` and amounts are uniform → return null.
3. If `hasOriginalCurrency`:
   - For each transaction, determine effective original amount: use `originalAmount` if present, else `amount` (same currency as the transaction).
   - Use the group's dominant `originalCurrency`.
   - If `< 3` charges, return null.
   - `first` = first amount, `latest` = last amount. Require `latest > first`.
   - Find the first charge above `first`. From that charge on, every later charge must be above `first` (at or below `first` → null). 7.99, 9.99, 7.99, 9.99 is not a Vampire.
   - `to` = `latest`; `percent` = (latest − first) / first; `endDate` = date of the latest charge.

---

## `detectDoppelganger.ts`

```ts
export function detectDoppelgangers(charges: RecurringCharge[]): RecurringCharge[]
```

1. Build buckets by canonical service key (`normalisedMerchant`, or the alias-map key).
2. A sibling is another charge in the same bucket whose date span overlaps this one (`first <= other.last && other.first <= last`). Series that end before another starts are not siblings.
3. `findDoubleChargeDates(charge)`: dates with two or more rows of the same amount inside the group.
4. If there are siblings or double-charge dates, return a new charge with one Doppelganger monster: `doppelgangerIds` = sorted sibling ids, `doubleChargeDates` when present.
5. Inputs are never mutated; unflagged charges are returned as-is.

---

## `detectGhost.ts`

```ts
export function isGhost(rawDescriptor: string, normalisedMerchant?: string): boolean
export function isGhostGroup(rawDescriptors: readonly string[], merchant: string): boolean
```

`isGhost` tests one RAW descriptor (before normalisation strips digits):
- fewer than 3 letters, **OR**
- non-letter, non-space characters outnumber letters, **OR**
- the normalised name is empty (only a processor prefix).

`isGhostGroup` is true only when every distinct raw descriptor of the group is a Ghost. A merchant in `knownMerchants.ts` is never a Ghost. There is no short-name shortcut: `PMT 009182` is a Ghost, `VEX` is not.

---

## `detectAll.ts` — main entry point

```ts
export function detectAll(
  transactions: Transaction[],
): RecurringCharge[]
```

Pipeline (every stage returns new objects; nothing is mutated):
1. Sort rows with `compareTransactions`
2. `mergePending` → `dropReversals` → `separateRefunds` → `{ spending, refunds }`
3. `hasOriginalCurrency` = any row has an `originalCurrency`
4. `groupRecurring(spending, refunds)`
5. Per charge: `detectVampire` → add the monster, or set `amountNote` when only the card amount moved
6. `detectDoppelgangers(charges)`
7. Per charge: `isGhostGroup(raw descriptors, merchant)` → add the Ghost monster
8. Sort by `compareCharges` (`annualCost` descending, then `id`) and return

---

## `knownMerchants.ts`

Small map of fictional brand aliases used only for Doppelganger detection. Example:
```ts
export const KNOWN_MERCHANT_ALIASES: ReadonlyMap<string, string> = new Map([
  ['Grimbyte Cloud', 'grimbyte-cloud'],
  ['Grimbyte Storage', 'grimbyte-cloud'],
]);
```

No real brand names. No trademarks.

---

## Demo fixture design

`src/fixtures/demo-statement.SYNTHETIC.csv` columns:
`Date,Description,Amount,Currency,OriginalAmount,OriginalCurrency`

| Merchant | Scenario |
|---|---|
| GRIMBYTE CLOUD | 15th monthly × 10, 28th monthly × 3 → two series, Doppelganger |
| HAUNT & STREAM | 7.99 → 9.99 USD, `OriginalAmount` matches → Vampire |
| SPECTER ABROAD | EUR charged in GBP equivalent; card amount wobbles; `OriginalAmount` constant → not Vampire, amountNote |
| CRYPT FITNESS | flat monthly, no monster |
| WRAITH READS | flat monthly, no monster |
| PMT 009182 | Ghost |
| PENDING: HAUNT & STREAM (Jan) | pending row; matching posted within 5 days → merged |
| GRIMBYTE CLOUD reversal pair | +/- same amount within 2 days → both dropped |
| DUNGEON QUARTERLY | every ~91 days → NOT a recurring group |
