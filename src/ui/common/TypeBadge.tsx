import { MonsterArt, type ArtKind } from '../art/MonsterArt.js';
import './TypeBadge.css';

export type BadgeKind = ArtKind | 'Tamed';

const LABEL: Record<BadgeKind, string> = {
  Vampire: 'Vampire',
  Doppelganger: 'Doppelganger',
  Ghost: 'Ghost',
  Zombie: 'Zombie',
  Trap: 'Trap',
  Dormant: 'Dormant',
  Dust: 'Dust',
  Tamed: 'Tamed',
};

/** Icon and text, so the type is never conveyed by colour alone. */
export function TypeBadge({ kind }: { kind: BadgeKind }) {
  const art: ArtKind = kind === 'Tamed' ? 'Dormant' : kind;
  return (
    <span class={`badge badge--${kind.toLowerCase()}`}>
      <MonsterArt kind={art} size={20} still />
      <span>{LABEL[kind]}</span>
    </span>
  );
}
