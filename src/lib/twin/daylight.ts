// The hour of a card as the floor's light (docs/35): four steps a day, one per card. Kept apart
// from the engine so a page can name the light without loading three.js.
import { cardStart, ist, N_PAST } from '@/lib/model/core';
import { offReason } from '@/lib/model/shed';

export type Daylight = 'night' | 'morning' | 'day' | 'evening';
export const daylightAt = (k: number): Daylight => (['night', 'morning', 'day', 'evening'] as const)[Math.floor(ist(cardStart(k)).h / 6) % 4];
/** Whether the card on show falls in a power cut (only past cards have one). */
export const powerCutAt = (k: number) => k < N_PAST && /power cut/i.test(offReason(k) ?? '');
