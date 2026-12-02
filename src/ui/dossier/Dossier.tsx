import { primaryType, type Monster } from '../../monsters/Monster.js';
import { formatMoney, formatPerPeriod } from '../../utils/currency.js';
import type { ArtKind } from '../art/MonsterArt.js';
import { MonsterArt } from '../art/MonsterArt.js';
import { Modal } from '../common/Modal.js';
import { TypeBadge } from '../common/TypeBadge.js';
import { useFocusOnMount } from '../common/useFocusOnMount.js';
import { badgesFor } from '../graveyard/GraveRow.js';
import { KillView } from '../killview/KillView.js';
import { closeDossier, dossierView } from '../uiState.js';
import { ChargeList } from './ChargeList.js';
import { TrapDetails } from './TrapDetails.js';
import { Interrogation } from './Interrogation.js';
import { MonsterExplain } from './MonsterExplain.js';
import './Dossier.css';

/**
 * The dossier dialog: why this charge is the monster it is, every charge, the
 * interrogation, and (after a "no") the way to the Kill view. Esc closes it and
 * focus returns to the grave.
 */
export function Dossier({ monster }: { monster: Monster }) {
  const view = dossierView.value;
  const returnToGrave = (): HTMLElement | null => document.getElementById(`grave-${monster.id}`);

  return (
    <Modal
      labelledBy={view === 'kill' ? 'kill-title' : 'dossier-title'}
      onClose={closeDossier}
      returnFocus={returnToGrave}
      size="lg"
    >
      {view === 'kill' ? (
        <KillView monster={monster} onBack={() => (dossierView.value = 'dossier')} onClose={closeDossier} />
      ) : (
        <DossierBody monster={monster} />
      )}
    </Modal>
  );
}

function DossierBody({ monster }: { monster: Monster }) {
  const { charge, state, types } = monster;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const art: ArtKind = state === 'killed' ? 'Dust' : (primaryType(types) ?? 'Dormant');

  return (
    <div class="dossier stack">
      <header class="dossier__head">
        <MonsterArt kind={art} size={96} />
        <div class="stack">
          <h2 id="dossier-title" ref={heading} tabIndex={-1} data-autofocus>
            {monster.name}
          </h2>
          <p class="muted">
            {formatPerPeriod(charge.latestAmount, charge.currency, charge.interval)} · {monster.trap ? 'would cost' : 'eats'}{' '}
            {formatMoney(charge.annualCost, charge.currency)} / year
          </p>
          <p class="dossier__badges">
            {badgesFor(monster).map((kind) => (
              <TypeBadge key={kind} kind={kind} />
            ))}
          </p>
        </div>
      </header>

      <MonsterExplain monster={monster} />

      {charge.amountNote && (
        <p class="note" role="note">
          {charge.amountNote}
        </p>
      )}

      <Interrogation monster={monster} />
      {monster.trap ? <TrapDetails trap={monster.trap} /> : <ChargeList charge={charge} name={monster.name} />}

      <button type="button" class="btn" onClick={closeDossier}>
        Close
      </button>
    </div>
  );
}
