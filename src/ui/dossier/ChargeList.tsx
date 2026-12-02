import type { RecurringCharge } from '../../detection/types.js';
import { formatMoney } from '../../utils/currency.js';
import { formatDisplayDate } from '../../utils/date.js';

/** Every charge with its date (collapsed: "Show all N charges"), then the related refunds. */
export function ChargeList({ charge, name }: { charge: RecurringCharge; name: string }) {
  const hasOriginal = charge.transactions.some((t) => t.originalAmount !== undefined && t.originalCurrency);
  return (
    <div class="stack">
      <section aria-labelledby="charges-title">
        <h3 id="charges-title">Every charge</h3>
        <details class="charges-disclosure">
          <summary>{`Show all ${charge.transactions.length} charge${charge.transactions.length === 1 ? '' : 's'}`}</summary>
        <table class="charges">
          <caption class="sr-only">
            Every charge for {name}, oldest first
          </caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Charged</th>
              {hasOriginal && <th scope="col">Original</th>}
            </tr>
          </thead>
          <tbody>
            {charge.transactions.map((t, i) => (
              <tr key={`${t.date}-${t.sourceLine}-${i}`}>
                <td>
                  {formatDisplayDate(t.date)}
                  {t.pending && <span class="muted"> (pending)</span>}
                </td>
                <td>{formatMoney(Math.abs(t.amount), t.currency)}</td>
                {hasOriginal && (
                  <td>
                    {t.originalAmount !== undefined && t.originalCurrency
                      ? formatMoney(Math.abs(t.originalAmount), t.originalCurrency)
                      : '—'}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        </details>
      </section>

      {charge.relatedRefunds.length > 0 && (
        <section aria-labelledby="refunds-title">
          <h3 id="refunds-title">Refunds and credits</h3>
          <ul class="explain__list">
            {charge.relatedRefunds.map((r, i) => (
              <li key={`${r.date}-${r.sourceLine}-${i}`}>
                {formatDisplayDate(r.date)}: <strong>{formatMoney(Math.abs(r.amount), r.currency)}</strong> back
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
