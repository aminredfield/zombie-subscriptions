# Requirements — Statement Parser

## Overview

Parse bank statement CSV files into a normalised list of transactions, fully in the browser. The parser is a pure-function pipeline with no network calls, no storage writes, and no logging of row contents. It is the first stage of the Zombie Subscriptions hunt: the output `Transaction[]` feeds the detection layer.

---

## Functional requirements

### FR-1 — Multi-bank CSV ingestion

**WHEN** a CSV string is passed to the parser  
**IT SHALL** strip a leading UTF-8 byte order mark (BOM, U+FEFF) before any other processing.

**IT SHALL** skip any preamble lines (metadata rows and blank lines before the header) and any lines beginning with `#`.

**WHEN** scanning for the header row  
**IT SHALL** treat the first line that contains at least one known header word (see FR-2) as the header. If no such line is found, it shall take the first non-comment line that contains at least two occurrences of the detected delimiter as the header, then return `NeedsColumnMapping`.

**WHEN** detecting the delimiter  
**IT SHALL** count occurrences of `,`, `;`, and `\t` on the header line and choose the most frequent as the delimiter.

**IT SHALL** correctly parse fields that are wrapped in double quotes, including fields that contain the delimiter, and fields that contain a literal `"` escaped as `""`.

---

### FR-2 — Column detection

**WHEN** the header row is identified  
**IT SHALL** map columns to roles by matching header cell text (case-insensitive, whitespace-trimmed) against known synonyms, including Russian and Uzbek variants:

| Role | Accepted names |
|---|---|
| Date | date, transaction date, booking date, value date, posted date, дата, дата операции, sana |
| Description | description, descriptor, merchant, name, narrative, details, memo, описание, назначение платежа, tavsif |
| Amount (signed) | amount, transaction amount, net amount, сумма, сумма операции, summa |
| Debit | debit, withdrawal, money out, charge, списание |
| Credit | credit, deposit, money in, payment, зачисление |
| Currency | currency, ccy, валюта, valyuta |
| Original amount | original amount, foreign amount, fx amount |
| Original currency | original currency, foreign currency, fx currency |
| Sign/direction | type, direction, dr/cr, transaction type |

**WHEN** any required role (date, description, or amount/debit/credit) is missing  
**IT SHALL** return a `NeedsColumnMapping` result containing: the raw header cells, and for each cell a heuristic guess at which role it might fill, so that the UI can present a column-mapping prompt.  
**IT SHALL NOT** guess silently; a `NeedsColumnMapping` result is not partial — no rows are parsed until the user resolves it.

---

### FR-3 — Date parsing and ambiguity

**IT SHALL** support the following date formats, including variants that carry a time component (the time part is ignored):

| Format | Example (date only) | Example (with time) |
|---|---|---|
| `YYYY-MM-DD` | `2026-09-01` | `2026-09-01 14:33` |
| `DD/MM/YYYY` | `01/09/2026` | `01/09/2026 14:33:05` |
| `MM/DD/YYYY` | `09/01/2026` | `09/01/2026 09:00` |
| `DD.MM.YYYY` | `01.09.2026` | `01.09.2026 14:33:05` |
| `D MMM YYYY` | `1 Sep 2026` | `1 Sep 2026 14:33` |

**WHEN** the format is determined  
**IT SHALL** convert every date to an ISO 8601 string (`YYYY-MM-DD`), discarding any time component.

**WHEN** the inferred format is slash-separated and no row in the file has a day-position value greater than 12  
**IT SHALL** return a `NeedsDateFormatChoice` result containing one example raw date value presented two ways (e.g. "1 September 2026 **or** 9 January 2026"), instead of guessing.  
**IT SHALL NOT** parse any rows until the user confirms the format.

---

### FR-4 — Amount normalisation

**IT SHALL** strip currency symbols (`$`, `€`, `£`, `¥`) and ISO currency codes (3 uppercase letters) from amount values before parsing.

**IT SHALL** detect the decimal separator once per file from all amount values:
- Scan every amount cell; if any cell's last non-digit character (after symbol/code stripping) is `.`, the file uses point-decimal.
- If any cell's last non-digit is `,`, the file uses comma-decimal.
- Default to `'.'` if no separator is found (integer amounts).

**IT SHALL** strip thousands separators — comma, period (whichever is not the decimal separator), regular space (U+0020), non-breaking space (U+00A0), and apostrophe (`'`) — before converting.

**IT SHALL** store amounts as integer minor units (e.g. 1299 for $12.99).

**IT SHALL** treat negative amounts (or non-empty Debit column values) as money out (negative integer).  
**IT SHALL** treat positive amounts (or non-empty Credit column values) as money in (positive integer).  
**WHEN** both Debit and Credit columns are present, **IT SHALL** combine them into one signed amount: `credit − debit`.

---

### FR-4b — Sign convention for positive-only statements

**WHEN** a sign/direction column is present (names: type, direction, dr/cr, transaction type; values DR/CR, debit/credit, D/C, out/in)  
**IT SHALL** use that column to determine sign: DR/debit/D/out → negative; CR/credit/C/in → positive.

**WHEN** no sign/direction column is present **AND** every amount in the file is positive (after sign-stripping)  
**IT SHALL** return a `NeedsSignChoice` result with one example row, asking whether these amounts represent money spent.  
**IT SHALL NOT** guess the sign silently; no rows are parsed until the user resolves it via `options.amountSign`.

---

### FR-5 — Multi-currency

**WHEN** Original Amount and Original Currency columns are present  
**IT SHALL** populate `originalAmount` (integer minor units, same sign convention) and `originalCurrency` on the transaction.

**WHEN** only a Currency column is present alongside Amount  
**IT SHALL** populate `currency` on the transaction.

**WHEN** neither is present  
**IT SHALL** leave `currency` as `""` and `originalAmount`/`originalCurrency` as `undefined`.

---

### FR-6 — Descriptor normalisation

**IT SHALL** expose a `normaliseDescriptor(raw: string): string` function that applies the following steps in order:

1. Strip known processor prefixes: `PAYPL *`, `PAYPAL *`, `SQ *`, `PP *`, `TST *` (case-insensitive).
2. Remove trailing reference numbers: any trailing sequence matching `\b\d{6,}\b`.
3. Remove trailing city/country tokens: last 1–2 all-uppercase tokens if they match a short bundled list of two-letter country codes (ISO 3166-1 alpha-2) or common city abbreviations.
4. Collapse runs of whitespace; trim; title-case the result.

**IT SHALL** store both `rawDescriptor` and `normalisedDescriptor` on each transaction.

---

### FR-7 — Pending and refund flags

**IT SHALL** set `pending: true` on a transaction if the descriptor begins with `PENDING:` or `PENDING ` (case-insensitive), or if the raw value is prefixed with `*`.

**IT SHALL** set `refund: true` on a transaction if the amount is positive **and** the descriptor contains `REFUND`, `REVERSAL`, `RETURN`, or `CREDIT` (case-insensitive).

These flags are informational; pending/refund detection does not suppress or merge rows in the parser (that happens in the detection layer).

---

### FR-8 — Error reporting

**WHEN** an individual row cannot be parsed (unparseable date, unparseable amount, wrong number of fields)  
**IT SHALL** record a `ParseError` for that row containing: 1-based line number, the raw line text, and a human-readable reason.  
**IT SHALL NOT** silently drop any row; every row either produces a `Transaction` or a `ParseError`.

---

### FR-9 — Pure functions and privacy

**IT SHALL** be implemented as pure functions with no side effects.  
**IT SHALL NOT** call `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, or `navigator.sendBeacon`.  
**IT SHALL NOT** write to `localStorage`, `sessionStorage`, or `IndexedDB`.  
**IT SHALL NOT** call `console.log` or any logger with row content.

---

## Property-based test requirements

### PBT-1 — Row count and sum preservation

**FOR ANY** generated valid statement (any supported dialect)  
**WHEN** parsed  
**THE** number of output transactions **SHALL** equal the number of data rows in the input, and the sum of `amount` values **SHALL** equal the sum of amounts encoded in the input.

### PBT-2 — Round-trip fidelity

**FOR ANY** generated transaction list  
**WHEN** serialised to CSV in any supported dialect and parsed back  
**THE** resulting transactions **SHALL** have the same `date`, `amount`, `currency`, `rawDescriptor` values as the originals.

### PBT-3 — Descriptor normalisation idempotency

**FOR ANY** generated raw descriptor string  
**`normaliseDescriptor(normaliseDescriptor(s))`** **SHALL** equal **`normaliseDescriptor(s)`**.

---

## Fixture requirements

Four SYNTHETIC CSV fixtures, each with `SYNTHETIC` in the filename and `# SYNTHETIC — all data is fictional` as the first line, using only fictional merchant names:

| Fixture | Dialect |
|---|---|
| `dialect-1-comma-iso.SYNTHETIC.csv` | Comma, `YYYY-MM-DD` dates with time parts, single signed amount column with `$` prefix, USD |
| `dialect-2-semicolon-ru.SYNTHETIC.csv` | Semicolon, `DD.MM.YYYY` dates, Russian headers, decimal comma, non-breaking-space thousands separator, Debit/Credit columns, RUB |
| `dialect-3-tab-preamble.SYNTHETIC.csv` | Tab, `DD/MM/YYYY` dates with unambiguous day > 12, 5-line preamble, GBP |
| `dialect-4-multicurrency.SYNTHETIC.csv` | Comma, `YYYY-MM-DD`, Amount + OriginalAmount + OriginalCurrency, mixed currencies |

---

## Out of scope

- PDF statement parsing
- OFX / QIF / XLS formats
- Persistence between sessions
- Server-side processing
