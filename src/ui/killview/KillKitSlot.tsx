import type { Monster } from '../../monsters/Monster.js';
import { KillKit } from './KillKit.js';

/**
 * The slot the hunt-ui spec left in the Kill view. It takes the monster so the kit
 * can pick its recipe, letters and notes without the Kill view changing.
 */
export function KillKitSlot({ monster }: { monster: Monster }) {
  return <KillKit monster={monster} />;
}
