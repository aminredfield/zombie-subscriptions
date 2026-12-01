---
inclusion: fileMatch
fileMatchPattern: 'src/parser/**,src/detection/**'
---

# Bank Statement CSV Formats — Practical Glossary

This file is active when editing `src/parser/` or `src/detection/`. It documents the real-world variability the parser and detectors must handle.

All examples use fictional merchants.

---

## Preamble lines

Many exports prepend metadata rows before the header:

```
Account: **** 1234
Period: 2026-01-01 to 2026-10-31
Downloaded: 2026-11-01

Date,Description,Amount
2026-09-15,GRIMBYTE CLOUD,-12.99
```

The parser must skip non-data rows until it finds a recognisable header line. Heuristic: a header row contains at least one of `date`, `amount`, `debit`, `credit`, `description`, `merchant` (case-insensitive).

---

## Delimiters and quoted fields

| Delimiter | Typical origin |
|---|---|
| `,` | Most English-locale exports |
| `;` | European locales (decimal comma) |
| `\t` | Some business banking portals |

Fields containing the delimiter or a newline are wrapped in double quotes. A literal `"` inside a quoted field is escaped as `""`:

```
2026-10-01,"HAUNT & SONS, LTD",-5.00
2026-10-02,"CROAK ""PREMIUM""  PLAN",-9.99
```

Sniff the delimiter before parsing. Count occurrences of `,`, `;`, and `\t` on the header line and pick the most frequent.

---

## Date formats

| Format | Example | Risk |
|---|---|---|
| `YYYY-MM-DD` | `2026-09-01` | Unambiguous |
| `DD/MM/YYYY` | `01/09/2026` | Ambiguous with MM/DD on days ≤ 12 |
| `MM/DD/YYYY` | `09/01/2026` | Ambiguous with DD/MM on days ≤ 12 |
| `DD.MM.YYYY` | `01.09.2026` | Common in Europe |
| `D MMM YYYY` | `1 Sep 2026` | Some UK banks |

**Disambiguation rule**: if any day-position value across the file is > 12, the format is unambiguously DD-first. If the entire file has day-position values ≤ 12, the format remains ambiguous. In that case, **do not pick a default silently** — surface a UI prompt showing one example row read both ways and ask the user to confirm:

> "We couldn't tell if dates are DD/MM or MM/DD. Here is an example:  
> `01/09/2026` → 1 September 2026 **or** 9 January 2026 — which is correct?"

Parse nothing further until the user answers.

---

## Amount formats

### Decimal separator and thousands grouping

| Style | Example | Locale |
|---|---|---|
| Point decimal, comma thousands | `1,234.56` | US, UK |
| Comma decimal, period thousands | `1.234,56` | DE, FR, ES |
| Comma decimal, space thousands | `1 234,56` | FR, CH |

Strip thousands separators after detecting the decimal separator. The decimal separator is the last non-digit character before the digits end.

### Signed single column vs split debit/credit

**Single column** (negative = debit):
```
Date,Description,Amount
2026-09-15,GRIMBYTE CLOUD,-12.99
2026-09-20,REFUND GRIMBYTE,12.99
```

**Split columns**:
```
Date,Description,Debit,Credit
2026-09-15,GRIMBYTE CLOUD,12.99,
2026-09-20,REFUND GRIMBYTE,,12.99
```

Normalise both to a single signed `amount` field (negative = money out) before any downstream logic.

---

## Multi-currency rows

Some statements include both the original transaction currency and the card-currency equivalent:

```
Date,Description,Amount,OriginalAmount,OriginalCurrency
2026-09-15,GRIMBYTE CLOUD,-14.23,-12.99,USD
```

When `OriginalAmount` and `OriginalCurrency` are present, use them for Vampire detection. If only the card-currency amount is available, do **not** classify a price change as a Vampire — show "Amount changed — may be currency conversion" instead.

---

## Merchant descriptors

Raw descriptors are noisy. Common patterns:

| Pattern | Example raw | Decoded merchant |
|---|---|---|
| Processor prefix | `PAYPL *GRIMBYTE` | Grimbyte |
| Square prefix | `SQ *HAUNT COFFEE` | Haunt Coffee |
| Trailing reference | `GRIMBYTE CLOUD 4829301` | Grimbyte Cloud |
| City/country suffix | `GRIMBYTE CLOUD LONDON GB` | Grimbyte Cloud |
| All-caps with spacing | `GRIMB Y TE CL OUD` | Grimbyte Cloud |

Normalisation steps:
1. Strip known processor prefixes (`PAYPL *`, `SQ *`, `PP *`, `TST *`).
2. Remove trailing sequences that look like reference numbers (`\b\d{6,}\b`).
3. Remove trailing city/country tokens (last 1–2 uppercase tokens after a space if they match a known country code or city list — keep the list short and fictional-brand-safe). Strip a trailing country code only after a city token or when the descriptor has at least 3 tokens, so `HOLLOW TV` is not read as `Hollow` + Tuvalu.
4. Collapse runs of spaces; trim; title-case.

A descriptor is a **Ghost** when no readable merchant name remains. Test the **raw** descriptor (normalisation strips reference digits, so `"PMT 004471"` would shrink to a harmless-looking `"Pmt"`). It is a Ghost if the raw descriptor:

- contains fewer than 3 letters, or
- is mostly digits or symbols: non-letter, non-space characters outnumber letters (e.g. `"PP*8837XQ"`, `"PMT 004471"`), or
- consists of only a processor prefix with no meaningful token after it.

A group of charges is a Ghost only when every distinct raw descriptor in it is unreadable. There is no short-name shortcut: a readable three-letter name such as `"VEX"` is not a Ghost.

A readable but unfamiliar name such as `"Grimbyte Cloud"` is **not** a Ghost — unfamiliarity alone is not a signal. If the descriptor maps to any entry in the bundled known-merchant map, it is never a Ghost regardless of how noisy the raw string looks.

---

## Pending vs posted rows

Some exports include both pending and posted versions of the same transaction:

```
2026-10-30,PENDING: GRIMBYTE CLOUD,-12.99
2026-11-01,GRIMBYTE CLOUD,-12.99
```

Heuristic: if a descriptor prefixed with `PENDING:` (or `*`) has a near-identical descriptor posted within 5 days with the same amount, treat them as one transaction and keep the posted row. If no match is found within the window, keep the pending row.

---

## Refunds and reversals

A refund is a positive amount with a descriptor that matches or echoes a recent negative charge:

```
2026-10-05,REFUND GRIMBYTE CLOUD,12.99
```

Reversals (same amount, same descriptor, opposite sign within 2 days) indicate a cancelled authorisation — exclude both rows from recurring detection. Refunds that arrive weeks later are legitimate credits and should reduce the net annual cost shown in the dossier.

---

## Recurring interval detection

| Interval | Day-gap range | Label |
|---|---|---|
| Weekly | 5–9 days | weekly |
| Monthly | 28–33 days | monthly |
| Yearly | 355–375 days | yearly |

A charge is recurring if at least **two** occurrences fall within one of the ranges above. Three or more occurrences with consistent gaps give higher confidence. Gaps outside all three ranges are not classified as recurring.

Quarterly (≈91 days) and semi-annual (≈183 days) charges are common but out of scope for this version — do not misclassify them as monthly or yearly.
