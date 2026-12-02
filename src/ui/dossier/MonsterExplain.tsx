import type { RecurringCharge } from '../../detection/types.js';
import { charges, getMonster } from '../../monsters/monsterStore.js';
import type { Monster } from '../../monsters/Monster.js';
import { formatMoney, formatPerPeriod } from '../../utils/currency.js';
import { formatDateSpan, formatDisplayDate } from '../../utils/date.js';
import { MonsterArt } from '../art/MonsterArt.js';
import { PriceChart } from './PriceChart.js';
import { priceSeries } from './priceSeries.js';

export const GHOST_TEXT = 'Unknown recurring charge — check it.';

function span(c: RecurringCharge): string {
  const first = c.transactions[0];
  const last = c.transactions[c.transactions.length - 1];
  return first && last ? formatDateSpan(first.date, last.date) : '';
}

/** Why this charge is the monster it is, in plain words, from its own data. */
export function MonsterExplain({ monster }: { monster: Monster }) {
  const { charge, types, state } = monster;
  const vampire = charge.monsters.find((m) => m.type === 'Vampire')?.vampire;
  const doppelganger = charge.monsters.find((m) => m.type === 'Doppelganger');
  const hasGhost = types.includes('Ghost');
  const { trap } = monster;
  const hasData = types.some((t) => t !== 'Zombie');

  const siblings = (doppelganger?.doppelgangerIds ?? [])
    .map((id) => charges.value.find((c) => c.id === id))
    .filter((c): c is RecurringCharge => c !== undefined);
  const doubleDates = doppelganger?.doubleChargeDates ?? [];
  const rawDescriptors = [...new Set(charge.transactions.map((t) => t.rawDescriptor))];

  return (
    <div class="explain stack">
      {vampire && (
        <section class="explain__block" aria-labelledby="explain-vampire">
          <h3 id="explain-vampire">
            <MonsterArt kind="Vampire" size={28} still /> Vampire
          </h3>
          <p>
            It crept up from <strong>{formatMoney(vampire.from, vampire.currency)}</strong> to{' '}
            <strong>{formatMoney(vampire.to, vampire.currency)}</strong> (+{vampire.percent.toFixed(1)}%) between{' '}
            {formatDisplayDate(vampire.startDate)} and {formatDisplayDate(vampire.endDate)}, and it never went
            back down. A Vampire drinks a little more each time.
          </p>
          <PriceChart {...priceSeries(charge)} />
        </section>
      )}

      {doppelganger && (
        <section class="explain__block" aria-labelledby="explain-doppelganger">
          <h3 id="explain-doppelganger">
            <MonsterArt kind="Doppelganger" size={28} still /> Doppelganger
          </h3>
          {siblings.length > 0 && (
            <>
              <p>The same service is also being charged here, in the same period:</p>
              <ul class="explain__list">
                {siblings.map((s) => (
                  <li key={s.id}>
                    <strong>{getMonster(s.id)?.name ?? s.merchant}</strong>, {formatPerPeriod(s.latestAmount, s.currency, s.interval)},{' '}
                    {span(s)}
                  </li>
                ))}
              </ul>
            </>
          )}
          {doubleDates.length > 0 && (
            <p>
              It was charged twice for the same amount on{' '}
              <strong>{doubleDates.map((d) => formatDisplayDate(d)).join(', ')}</strong>. Both charges are
              listed below.
            </p>
          )}
        </section>
      )}

      {hasGhost && (
        <section class="explain__block" aria-labelledby="explain-ghost">
          <h3 id="explain-ghost">
            <MonsterArt kind="Ghost" size={28} still /> Ghost
          </h3>
          <p>
            <strong>{GHOST_TEXT}</strong> The statement does not say who is being paid. This is how it
            appears:
          </p>
          <ul class="explain__list">
            {rawDescriptors.map((raw) => (
              <li key={raw}>
                <code>{raw}</code>
              </li>
            ))}
          </ul>
          <p class="muted">Try searching your email or app receipts for it. If you cannot place it, ask your bank.</p>
        </section>
      )}

      {trap && (
        <section class="explain__block" aria-labelledby="explain-trap">
          <h3 id="explain-trap">
            <MonsterArt kind="Trap" size={28} still /> Trap
          </h3>
          <p>
            A free trial that is about to turn into a paid plan. You told us about it: a statement cannot show a
            trial, so this was never read from your transactions.
          </p>
        </section>
      )}
      {(state === 'zombie' || state === 'killed') && !trap && (
        <section class="explain__block" aria-labelledby="explain-zombie">
          <h3 id="explain-zombie">
            <MonsterArt kind="Zombie" size={28} still /> Zombie
          </h3>
          <p>You said you don't use it, so it is a Zombie: it keeps feeding on your card until it is cancelled.</p>
        </section>
      )}

      {!hasData && state !== 'zombie' && state !== 'killed' && (
        <section class="explain__block" aria-labelledby="explain-dormant">
          <h3 id="explain-dormant">
            <MonsterArt kind="Dormant" size={28} still /> Dormant
          </h3>
          <p>
            It is asleep. Nothing in the statement marks it as a Vampire, Doppelganger or Ghost, and a statement
            cannot show whether you use something. Answer below to wake it.
          </p>
        </section>
      )}
    </div>
  );
}
