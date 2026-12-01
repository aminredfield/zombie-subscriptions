import type { Trap } from '../../detection/types.js';
import { formatMoney } from '../../utils/currency.js';
import { daysUntil, formatCountdown, formatDisplayDate } from '../../utils/date.js';

/** What the user told us about a trial. Replaces the charge list, because a trap has no charges yet. */
export function TrapDetails({ trap }: { trap: Trap }) {
  return (
    <section aria-labelledby="trap-details-title">
      <h3 id="trap-details-title">The trial</h3>
      <dl class="trap-details">
        <div>
          <dt>Service</dt>
          <dd>{trap.service}</dd>
        </div>
        <div>
          <dt>Trial ends</dt>
          <dd>
            {formatDisplayDate(trap.trialEndDate)} ({formatCountdown(daysUntil(trap.trialEndDate, new Date()))})
          </dd>
        </div>
        <div>
          <dt>Then</dt>
          <dd>
            {formatMoney(trap.price, trap.currency)} / {trap.interval === 'yearly' ? 'year' : 'month'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
