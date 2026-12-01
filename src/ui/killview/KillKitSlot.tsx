import type { Monster } from '../../monsters/Monster.js';

/**
 * KILL-KIT SLOT (empty on purpose).
 *
 * The next spec ("kill-kit") renders the per-merchant cancel recipe, the
 * cancellation letter, the dispute template, the .ics reminder and Trap entry
 * here. Until then this is a marked placeholder. It takes the monster so the
 * kit can look up its recipe without the Kill view changing.
 */
export function KillKitSlot({ monster }: { monster: Monster }) {
  return (
    <section class="kit-slot" aria-labelledby="kit-title" data-slot="kill-kit" data-monster={monster.id}>
      <h3 id="kit-title">Kill kit</h3>
      <p class="muted">
        Cancel steps, a cancellation letter and a dispute template are coming in the next update.
      </p>
    </section>
  );
}
