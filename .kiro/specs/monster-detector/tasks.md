# Tasks — Monster Detector

- [x] Task 1 — Detection types
- [x] Task 2 — Stable ID
- [x] Task 3 — Pre-processing (pending merge, reversal drop, refund separation)
- [x] Task 4 — Interval classification and cadence splitting
- [x] Task 5 — Recurring group builder
- [x] Task 6 — Ghost detection
- [x] Task 7 — Vampire detection
- [x] Task 8 — Doppelganger detection
- [x] Task 9 — Known-merchant map and Trap utilities
- [x] Task 10 — detectAll orchestrator
- [x] Task 11 — Update demo fixture
- [x] Task 12 — Demo integration test
- [x] Task 13 — Property-based tests
- [x] Task 14 — Missed charges continue a series (2x/3x gap); Doppelgangers must overlap in time
- [x] Task 15 — Vampire: no later charge at or below the first price after the rise; `to` = latest
- [x] Task 16 — Ghost on raw descriptors, no short-name shortcut
- [x] Task 17 — Same-day double charge → Doppelganger, both rows kept
- [x] Task 18 — Deterministic output order (annualCost descending, then id); total input order
- [x] Task 19 — Refunds: strip refund words, attach to the closest earlier charge of the same merchant and currency
- [x] Task 20 — Rename `dopplegangerIds` → `doppelgangerIds` everywhere
- [x] Task 21 — `normaliseDescriptor`: trailing country code only after a city token or with ≥ 3 tokens
- [x] Task 22 — No mutation of inputs; new property tests (PBT-D1 order, PBT-D5 missed charge)

---

## Task 1 — Detection types

**File**: `src/detection/types.ts`

Export: `MonsterType`, `VampireInfo`, `Monster`, `RecurringCharge`, `Trap`, `TrapSuggestion`.
Re-export `Transaction` from `../parser/types.js` for downstream convenience.
No logic.

**Done when**: `tsc` compiles with no errors.

---

## Task 2 — Stable ID

**File**: `src/detection/stableId.ts`

```ts
export function stableId(merchant: string, currency: string, interval: string, seriesIndex: number): string
```

djb2 hash of `${merchant}|${currency}|${interval}|${seriesIndex}`. Returns 10-char lowercase hex.
Unit tests: same input → same output; different inputs → different outputs; order of series matters.

**Done when**: unit tests pass.

---

## Task 3 — Pre-processing

**File**: `src/detection/preprocess.ts`

Exports: `mergePending`, `dropReversals`, `separateRefunds`.

Unit tests:
- Pending with a matching posted row within 5 days → posted row kept, pending dropped.
- Pending with no match → kept as-is.
- Reversal pair within 2 days → both dropped; other rows unaffected.
- Reversal outside 2 days → kept.
- Refund transactions routed to the refunds bucket; spending to the other.

**Done when**: unit tests pass.

---

## Task 4 — Interval classification and cadence splitting

**File**: `src/detection/groupRecurring.ts` (first part — exported helpers)

Exports: `classifyGap`, `splitByCadence`, `dominantInterval`.

Unit tests:
- `classifyGap(7)` → `'weekly'`; `classifyGap(30)` → `'monthly'`; `classifyGap(365)` → `'yearly'`.
- `classifyGap(91)` → `null`; `classifyGap(183)` → `null`.
- `splitByCadence` on GRIMBYTE CLOUD (15th and 28th monthly) → two sub-groups.
- Sub-group with 1 charge returns nothing (< 2 required).

**Done when**: unit tests pass.

---

## Task 5 — Recurring group builder

**File**: `src/detection/groupRecurring.ts` (complete)

Export: `groupRecurring(spending: Transaction[], refunds: Transaction[]): RecurringCharge[]`

Unit tests:
- Monthly charges → `interval: 'monthly'`, `annualCost = |latestAmount| * 12`.
- Weekly charges → `interval: 'weekly'`, `annualCost = |latestAmount| * 52`.
- Yearly charges → `interval: 'yearly'`, `annualCost = |latestAmount| * 1`.
- Refund attached to matching group.
- Deterministic: shuffled input → same ids and amounts.

**Done when**: unit tests pass.

---

## Task 6 — Ghost detection

**File**: `src/detection/detectGhost.ts`

Export: `isGhost(merchant: string): boolean`

Unit tests:
- `'PMT 009182'` → `true`.
- `'PP*8837XQ'` → `true`.
- `'Grimbyte Cloud'` → `false`.
- `'AB'` (< 3 letters) → `true`.
- `''` → `true`.
- Known-merchant-map entry → `false` (import from `knownMerchants.ts`).

**Done when**: unit tests pass.

---

## Task 7 — Vampire detection

**File**: `src/detection/detectVampire.ts`

Export: `detectVampire(charge: RecurringCharge, hasOriginalCurrency: boolean): Monster | null`
Export: `hasAmountChanged(charge: RecurringCharge): boolean`

Unit tests:
- 3+ charges, amount rose and never went below first → Vampire with correct `from`/`to`/`percent`.
- Amount rose then fell back below first → no Vampire.
- < 3 charges → no Vampire.
- `hasOriginalCurrency = false` and amounts vary → no Vampire (caller sets `amountNote`).
- Card-currency wobbles while `originalAmount` constant → no Vampire.

**Done when**: unit tests pass.

---

## Task 8 — Doppelganger detection

**File**: `src/detection/detectDoppelganger.ts`

Export: `detectDoppelgangers(charges: RecurringCharge[]): RecurringCharge[]`

Unit tests:
- Two groups with the same merchant → both get `dopplegangerIds` pointing to each other.
- Two groups mapped to the same alias in `knownMerchants` → linked.
- Two charges same day, same amount, same merchant → linked.
- Unrelated merchants → no Doppelganger.

**Done when**: unit tests pass.

---

## Task 9 — Known-merchant map and Trap utilities

**Files**: `src/detection/knownMerchants.ts`, `src/detection/trap.ts`

`knownMerchants.ts`: fictional brand aliases only. No real brand names.

`trap.ts`:
- `createTrap(params)`: validates `service` (non-empty string), `trialEndDate` (valid future ISO date), `price` (non-negative integer), `currency` (3-char string). Returns `Trap` or throws `Error`.
- `extractTrialFromEmail(text)`: pure string analysis returning `TrapSuggestion`; must include a disclaimer that the user should verify the results.

Unit tests for both.

**Done when**: unit tests pass.

---

## Task 10 — detectAll orchestrator

**File**: `src/detection/detectAll.ts`

Export: `detectAll(transactions: Transaction[]): RecurringCharge[]`

Compose: preprocess → groupRecurring → vampire → doppelganger → ghost.
No side effects. Deterministic.

Unit tests:
- Empty input → empty output.
- One charge → no recurring group.
- Two matching monthly charges → one group.
- Correct monster composition on a hand-crafted set.

**Done when**: unit tests pass.

---

## Task 11 — Update demo fixture

**File**: `src/fixtures/demo-statement.SYNTHETIC.csv`

Add `OriginalAmount,OriginalCurrency` columns per the design. Add SPECTER ABROAD (FX wobble). Add PENDING/posted pair. Add reversal pair. Add quarterly DUNGEON QUARTERLY. Keep SYNTHETIC header. All brands fictional.

**Done when**: `parseCsv(demoFixture)` returns `ParseSuccess` with 0 errors.

---

## Task 12 — Demo integration test

**File**: `src/detection/detectAll.test.ts`

Import the demo fixture with `?raw`, parse it, run `detectAll`.

Assert exact expected values:
- Number of groups.
- GRIMBYTE CLOUD: two groups both `monthly`, linked as Doppelganger.
- HAUNT & STREAM: `Vampire` monster with `from: 799`, `to: 999`.
- SPECTER ABROAD: no Vampire, `amountNote` set.
- PMT 009182: `Ghost` monster.
- Annual costs for each group.
- PENDING row merged; reversal pair absent.
- DUNGEON QUARTERLY: not in groups.

**Done when**: all assertions pass.

---

## Task 13 — Property-based tests

**File**: `src/detection/detection.property.test.ts`

PBT-D1: shuffle input → same ids, monsters, annualCosts.
PBT-D2: shift dates ±≤2 days within band → same groups.
PBT-D3: change card amount, keep originalAmount → no Vampire created.
PBT-D4: add one-off transactions → existing groups unchanged.

**Done when**: all 4 properties pass with ≥ 100 runs each.

---

## Review fixes (tasks 14–22)

Regression tests live in `src/detection/detectAll.regression.test.ts` (one group per item), plus unit tests in `groupRecurring.test.ts`, `detectVampire.test.ts`, `detectGhost.test.ts`, `detectDoppelganger.test.ts` and the item-8 cases in `src/parser/parseCsv.test.ts`.

| Task | Files | Regression test |
|---|---|---|
| 14 | `groupRecurring.ts`, `detectDoppelganger.ts` | VEXA PLAY with one or two missing months stays one series; cancel-and-resubscribe is not a Doppelganger; quarterly stays unclassified |
| 15 | `detectVampire.ts` | 7.99, 9.99, 7.99, 9.99 is not a Vampire; `to` is the latest price |
| 16 | `detectGhost.ts`, `detectAll.ts` | `PMT 009182` Ghost, `VEX` not; one readable raw descriptor clears the group |
| 17 | `groupRecurring.ts`, `detectDoppelganger.ts` | Two identical same-day rows: Doppelganger with `doubleChargeDates`, both rows kept, `annualCost` unchanged |
| 18 | `preprocess.ts`, `groupRecurring.ts`, `detectAll.ts` | Reversed rows give the same ids in the same order; ties break by id |
| 19 | `groupRecurring.ts` | `Refund Crypt Fitness` and `Возврат …` attach; closest earlier series wins; no earlier charge or other currency → unattached |
| 20 | `types.ts`, `detectDoppelganger.ts`, tests | Neither a group nor a monster has a `dopplegangerIds` key |
| 21 | `src/parser/normaliseDescriptor.ts` | `HOLLOW TV` → `Hollow Tv`; `LONDON GB` → `London`; `HAUNT COFFEE GB` → `Haunt Coffee` |
| 22 | all of the above | `detectAll` and `groupRecurring` run on deeply frozen inputs; PBT-D1 (order) and PBT-D5 (missed charge) |