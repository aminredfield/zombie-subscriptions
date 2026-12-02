import { useMemo } from 'preact/hooks';
import { buildReportText, REPORT_FILENAME } from '../../monsters/reportText.js';
import { backToHunt } from '../../monsters/parseSession.js';
import { monsters, saved } from '../../monsters/monsterStore.js';
import { primaryType } from '../../monsters/Monster.js';
import { formatMoney } from '../../utils/currency.js';
import { MonsterArt } from '../art/MonsterArt.js';
import { TrophyArt } from '../art/TrophyArt.js';
import { downloadText } from '../common/download.js';
import { useFocusOnMount } from '../common/useFocusOnMount.js';
import { startOver } from '../uiState.js';
import { epitaphLine } from './epitaph.js';
import { countUpValue, useCountUp } from './useCountUp.js';
import './Report.css';

/**
 * End of the hunt: the saved total counting up, what was killed and tamed, and a
 * wall of small tombstones with an epitaph for each kill. Laid out to read well
 * in a screenshot.
 */
export function Report() {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const all = monsters.value;
  const killed = all.filter((m) => m.state === 'killed');
  const tamedCount = all.filter((m) => m.state === 'tamed').length;
  const stillHaunting = all.length - killed.length - tamedCount;
  const entries = saved.value;
  const today = useMemo(() => new Date(), []);
  const progress = useCountUp();

  return (
    <section class="report stack" aria-labelledby="report-title">
      <header class="report__banner">
        <TrophyArt size={72} />
        <h2 id="report-title" ref={heading} tabIndex={-1}>
          End of the hunt
        </h2>
      </header>
      <dl class="report__stats">
        <div class="report__stat report__stat--hero">
          <dt>Saved per year</dt>
          <dd data-testid="report-saved">
            {entries.length === 0 ? (
              'Nothing yet'
            ) : (
              <ul>
                {entries.map((e) => (
                  <li key={e.currency}>{formatMoney(countUpValue(e.minor, progress), e.currency)}</li>
                ))}
              </ul>
            )}
          </dd>
        </div>
        <div class="report__stat">
          <dt>Monsters killed</dt>
          <dd data-testid="report-killed">{killed.length}</dd>
        </div>
        <div class="report__stat">
          <dt>Tamed</dt>
          <dd data-testid="report-tamed">{tamedCount}</dd>
        </div>
        <div class="report__stat">
          <dt>Still haunting you</dt>
          <dd data-testid="report-remaining">{stillHaunting}</dd>
        </div>
      </dl>
      <section aria-labelledby="trophies-title">
        <h3 id="trophies-title">Trophies</h3>
        {killed.length === 0 ? (
          <p class="muted">No trophies yet. Cancel something, kill its monster, and come back.</p>
        ) : (
          <ul class="trophy-wall">
            {killed.map((m) => (
              <li key={m.id} class="trophy-stone">
                <MonsterArt kind={primaryType(m.types) ?? 'Zombie'} size={40} still class="trophy-stone__art" />
                <strong class="trophy-stone__name">{m.name}</strong>
                <p class="trophy-stone__epitaph">{epitaphLine(m, today)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div class="report__actions">
        <button
          type="button"
          class="btn btn--primary"
          onClick={() => downloadText(REPORT_FILENAME, buildReportText(all, new Date()))}
        >
          Download report
        </button>
        <button type="button" class="btn" onClick={backToHunt}>
          Back to the graveyard
        </button>
        <button type="button" class="btn" onClick={startOver}>
          Hunt another statement
        </button>
      </div>
    </section>
  );
}
