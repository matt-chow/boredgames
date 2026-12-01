import { settings } from '../../../client/lib/settings.svelte';
import { noise, tone } from '../../../client/lib/sound';
import { load, save } from '../../../client/lib/storage';

/** This device's table: the felt, how fast cards and chips move, and the sounds. Nothing here reaches the server. */
export type Felt = 'forest' | 'graphite';
export interface PokerPrefs {
  felt: Felt;
  /** Multiplies every deal, reveal and chip movement. */
  speed: number;
  sfx: boolean;
  sfxVol: number;
}

const KEY = 'poker.prefs';
export const prefs = $state<PokerPrefs>({ felt: 'forest', speed: 1, sfx: true, sfxVol: 0.7, ...load<Partial<PokerPrefs>>(KEY, {}) });
if (prefs.felt !== 'graphite') prefs.felt = 'forest';
if (![0.6, 1, 1.5].includes(prefs.speed)) prefs.speed = 1;
$effect.root(() => {
  $effect(() => {
    save(KEY, $state.snapshot(prefs));
    // On the root so the lobby, the table and the dialogs all wear the same felt.
    document.documentElement.dataset.pkFelt = prefs.felt;
  });
});

/** A duration in ms at the chosen speed; 0 with reduced motion. */
export const ms = (base: number) => (settings.instant ? 0 : Math.round(base * prefs.speed));

const on = () => prefs.sfx && !settings.muted;
const v = (g: number) => g * prefs.sfxVol;

export const sounds = {
  deal: (delay = 0) => on() && noise(0.06, { gain: v(0.14), freq: 3600, delay }),
  flip: (delay = 0) => on() && (noise(0.05, { gain: v(0.14), freq: 3200, delay }), noise(0.05, { gain: v(0.1), freq: 2600, delay: delay + 0.06 })),
  /** Clay chips: two quick clicks. */
  chips: (delay = 0) => on() && (tone(2600, 0.04, { type: 'triangle', gain: v(0.07), delay }), tone(3100, 0.05, { type: 'triangle', gain: v(0.06), delay: delay + 0.05 })),
  /** Two knuckles on the felt. */
  check: () => on() && (tone(170, 0.06, { type: 'triangle', gain: v(0.2) }), tone(170, 0.06, { type: 'triangle', gain: v(0.18), delay: 0.12 })),
  fold: () => on() && noise(0.14, { gain: v(0.1), freq: 1800 }),
  win: (delay = 0) => on() && [523, 659, 784].forEach((f, i) => tone(f, 0.4, { gain: v(0.08), delay: delay + i * 0.08 })),
  turn: () => on() && (tone(659, 0.16, { gain: v(0.11) }), tone(988, 0.3, { gain: v(0.09), delay: 0.1 })),
  chat: () => on() && tone(1250, 0.05, { gain: v(0.05) }),
  warn: () => on() && tone(440, 0.12, { type: 'square', gain: v(0.03) }),
};
