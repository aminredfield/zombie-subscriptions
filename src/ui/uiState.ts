/**
 * uiState.ts
 * Which dialog is open. View state only; hunt state lives in monsters/.
 */

import { signal } from '@preact/signals';
import { resetSession } from '../monsters/parseSession.js';

export type DossierView = 'dossier' | 'kill';

/** The monster whose dossier is open, if any. */
export const openMonsterId = signal<string | null>(null);

export const dossierView = signal<DossierView>('dossier');

export const privacyOpen = signal<boolean>(false);
/** The "Add a trap" dialog. */
export const trapDialogOpen = signal<boolean>(false);

export function openDossier(id: string): void {
  dossierView.value = 'dossier';
  openMonsterId.value = id;
}

export function closeDossier(): void {
  openMonsterId.value = null;
  dossierView.value = 'dossier';
}

/** Forget the statement and every open dialog. */
export function startOver(): void {
  closeDossier();
  privacyOpen.value = false;
  trapDialogOpen.value = false;
  resetSession();
}
