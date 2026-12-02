import { useId, useMemo, useState } from 'preact/hooks';
import type { RecurringCharge } from '../../detection/types.js';
import { buildCancellationLetter, validateLast4 } from '../../killkit/letterTemplate.js';
import { buildDisputeLetter } from '../../killkit/disputeTemplate.js';
import { buildKitPlan } from '../../killkit/kitPlan.js';
import type { PriceRise } from '../../killkit/types.js';
import { charges } from '../../monsters/monsterStore.js';
import type { Monster } from '../../monsters/Monster.js';
import { buildTrapIcs, icsFilename } from '../../traps/exportIcs.js';
import { formatMoney } from '../../utils/currency.js';
import { slugify } from '../../utils/slug.js';
import { downloadText } from '../common/download.js';
import type { ComponentChildren } from 'preact';
import { KitStep } from './KitStep.js';
import { LetterBlock } from './LetterBlock.js';
import './KillKit.css';

function siblingsOf(charge: RecurringCharge): RecurringCharge[] {
  const ids = charge.monsters.find((m) => m.type === 'Doppelganger')?.doppelgangerIds ?? [];
  return ids.map((id) => charges.value.find((c) => c.id === id)).filter((c): c is RecurringCharge => c !== undefined);
}

interface Step {
  key: string;
  headingId: string;
  title: string;
  body: ComponentChildren;
}

/** A copy of `set` with `key` added or removed. */
export function toggled(set: ReadonlySet<string>, key: string, on: boolean): ReadonlySet<string> {
  const next = new Set(set);
  if (on) next.add(key);
  else next.delete(key);
  return next;
}

function priceRiseOf(monster: Monster): PriceRise | undefined {
  if (!monster.types.includes('Vampire')) return undefined;
  return monster.charge.monsters.find((m) => m.type === 'Vampire')?.vampire;
}

/**
 * Everything needed to cancel: the recipe, what to do first for a Ghost, which
 * series dies for a Doppelganger, and a letter and dispute message to copy or
 * download. Nothing typed here is stored, and nothing leaves the tab except the
 * files the user downloads.
 */
export function KillKit({ monster }: { monster: Monster }) {
  const uid = useId();
  const today = useMemo(() => new Date(), []);
  const { trap } = monster;
  const [serviceName, setServiceName] = useState(monster.name);
  const [userName, setUserName] = useState('');
  const [last4Raw, setLast4Raw] = useState('');
  /** Steps the user ticked off. In memory only, like everything else. */
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());

  const last4 = validateLast4(last4Raw);
  const priceRise = priceRiseOf(monster);
  // A Ghost's recipe follows the name the user typed once it is no longer the raw statement text.
  const ghostName =
    monster.types.includes('Ghost') && serviceName.trim() !== monster.name.trim() ? serviceName.trim() : '';
  const plan = useMemo(
    () =>
      buildKitPlan({
        charge: monster.charge,
        siblings: siblingsOf(monster.charge),
        types: monster.types,
        ...(ghostName !== '' ? { recipeName: ghostName } : {}),
        ...(trap
          ? {
              recipeName: trap.service,
              trial: {
                trialEndDate: trap.trialEndDate,
                priceText: `${formatMoney(trap.price, trap.currency)} / ${trap.interval === 'yearly' ? 'year' : 'month'}`,
              },
            }
          : {}),
      }),
    [monster, trap, ghostName],
  );

  const common = {
    serviceName,
    today,
    ...(userName.trim() !== '' ? { userName: userName.trim() } : {}),
    ...(last4.ok && last4.value !== '' ? { last4: last4.value } : {}),
  };
  const cancelText = buildCancellationLetter({
    ...common,
    ...(priceRise ? { priceRise } : {}),
  });
  const disputeText = buildDisputeLetter(common);
  const slug = slugify(serviceName);
  const { recipe } = plan;

  const steps: Step[] = [];
  if (plan.findOut) {
    steps.push({
      key: 'findout',
      headingId: `${uid}-findout`,
      title: plan.findOut.heading,
      body: (
        <ol class="kit__steps">
          {plan.findOut.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ),
    });
  }
  steps.push({
    key: 'cancel',
    headingId: `${uid}-cancel`,
    title: recipe.generic ? 'How to cancel (general steps)' : 'How to cancel',
    body: (
      <>
        {recipe.generic && (
          <p class="muted">We have no step-by-step recipe for this service, so these steps work for most.</p>
        )}
        {recipe.cancelUrl && (
          <p>
            <a class="kit__link" href={recipe.cancelUrl} target="_blank" rel="noopener noreferrer">
              Open the cancel page for {recipe.merchant}
              <span class="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        )}
        <ol class="kit__steps">
          {recipe.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {recipe.friction.length > 0 && (
          <div class="kit__friction">
            <h5>Watch out for</h5>
            <ul>
              {recipe.friction.map((f) => (
                <li key={f.text}>{f.text}</li>
              ))}
            </ul>
          </div>
        )}
      </>
    ),
  });
  if (trap) {
    steps.push({
      key: 'ics',
      headingId: `${uid}-ics`,
      title: 'Reminder',
      body: (
        <>
          <p class="muted">A calendar file that reminds you 2 days before the trial ends. It stays on your device.</p>
          <button
            type="button"
            class="btn"
            onClick={() => downloadText(icsFilename(trap), buildTrapIcs(trap), 'text/calendar')}
          >
            Download calendar reminder (.ics)
          </button>
        </>
      ),
    });
  }
  steps.push({
    key: 'fill',
    headingId: `${uid}-fill`,
    title: 'Fill in the letters',
    body: (
      <div class="stack">
        <p class="muted">All optional. What you type stays in this tab and is only used to write the letters below.</p>
        <div class="mapping__row">
          <label for={`${uid}-service`}>Service name</label>
          <input
            id={`${uid}-service`}
            class="field"
            type="text"
            autocomplete="off"
            value={serviceName}
            onInput={(e) => setServiceName(e.currentTarget.value)}
          />
        </div>
        <div class="mapping__row">
          <label for={`${uid}-name`}>Your name</label>
          <input
            id={`${uid}-name`}
            class="field"
            type="text"
            autocomplete="off"
            value={userName}
            onInput={(e) => setUserName(e.currentTarget.value)}
          />
        </div>
        <div class="mapping__row">
          <label for={`${uid}-last4`}>Last 4 digits of the card</label>
          <input
            id={`${uid}-last4`}
            class="field"
            type="text"
            inputMode="numeric"
            maxLength={4}
            autocomplete="off"
            value={last4Raw}
            aria-invalid={last4.ok ? undefined : 'true'}
            aria-describedby={last4.ok ? undefined : `${uid}-last4-error`}
            onInput={(e) => setLast4Raw(e.currentTarget.value)}
          />
          <p id={`${uid}-last4-error`} class="form-errors" role="alert">
            {last4.ok ? '' : last4.message}
          </p>
        </div>
      </div>
    ),
  });
  steps.push({
    key: 'letter',
    headingId: `${uid}-cancel-letter-title`,
    title: 'Cancellation letter',
    body: (
      <LetterBlock
        bare
        id={`${uid}-cancel-letter`}
        title="Cancellation letter"
        intro="Send it to the service. Fill the [placeholders] before you do."
        text={cancelText}
        filename={`cancellation-letter-${slug}.txt`}
      />
    ),
  });
  // A trial has no charges yet, so there is nothing to dispute.
  if (!trap) {
    steps.push({
      key: 'dispute',
      headingId: `${uid}-dispute-letter-title`,
      title: 'Dispute message',
      body: (
        <LetterBlock
          bare
          id={`${uid}-dispute-letter`}
          title="Dispute message"
          intro="Only for a charge taken after you cancelled. Send it to your bank or card provider."
          text={disputeText}
          filename={`dispute-letter-${slug}.txt`}
        />
      ),
    });
  }
  const doneCount = steps.filter((s) => done.has(s.key)).length;

  return (
    <section class="kit stack" aria-labelledby={`${uid}-title`} data-slot="kill-kit" data-monster={monster.id}>
      <h3 id={`${uid}-title`}>Kill kit</h3>

      {plan.killNote && <p class="kit__note">{plan.killNote}</p>}
      {plan.priceRiseNote && <p class="kit__note">{plan.priceRiseNote}</p>}

      <p class="kit__progress" role="status">
        {doneCount} of {steps.length} steps done
      </p>
      <ol class="kit__checklist">
        {steps.map((step, index) => (
          <KitStep
            key={step.key}
            headingId={step.headingId}
            title={step.title}
            defaultOpen={index === 0}
            done={done.has(step.key)}
            onDoneChange={(value) => setDone(toggled(done, step.key, value))}
          >
            {step.body}
          </KitStep>
        ))}
      </ol>    </section>
  );
}
