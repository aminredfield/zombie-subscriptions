import { buildReportText, REPORT_FILENAME } from '../../monsters/reportText.js';
import { downloadText } from '../common/download.js';
import { backToHunt } from '../../monsters/parseSession.js';
import { monsters, saved } from '../../monsters/monsterStore.js';
import { WEAPON_NAME, weaponFor } from '../../monsters/Monster.js';
import { formatMoney } from '../../utils/currency.js';
import { TrophyArt } from '../art/TrophyArt.js';
import { useFocusOnMount } from '../common/useFocusOnMount.js';
import { startOver } from '../uiState.js';
import './Report.css';

/** End of the hunt: what was killed, what it saves per year, what was tamed, and a trophy for each kill. */
export function Report() {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const all = monsters.value;
  const killed = all.filter((m) => m.state === 'killed');
  const tamedCount = all.filter((m) => m.state === 'tamed').length;
  const stillHaunting = all.length - killed.length - tamedCount;
  const entries = saved.value;

  return (
    <section class="report stack" aria-labelledby="report-title">
      <h2 id="report-title" ref={heading} tabIndex={-1}>
        End of the hunt
      </h2>

      <dl class="report__stats">
        <div class="report__stat">
          <dt>Monsters killed</dt>
          <dd data-testid="report-killed">{killed.length}</dd>
        </div>
        <div class="report__stat">
          <dt>Saved per year</dt>
          <dd data-testid="report-saved">
            {entries.length === 0 ? (
              'Nothing yet'
            ) : (
              <ul>
                {entries.map((e) => (
                  <li key={e.currency}>{formatMoney(e.minor, e.currency)}</li>
                ))}
              </ul>
            )}
          </dd>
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
          <ul class="trophies">
            {killed.map((m) => (
              <li key={m.id} class="trophy">
                <TrophyArt size={44} />
                <div>
                  <strong>{m.name}</strong>
                  <p class="muted">
                    {WEAPON_NAME[weaponFor(m.types)]} · saved {formatMoney(m.charge.annualCost, m.charge.currency)} / year
                  </p>
                </div>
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
