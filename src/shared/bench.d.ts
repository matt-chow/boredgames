/**
 * True only on a dev server started with `--mode bench` (see vite.config.ts); it decides whether the deck bench can be
 * hosted. Vite replaces it with a plain literal, so guard with it directly: a build then drops the branch.
 * `scripts/no-bench.mjs` checks that nothing of the bench is left in the bundles.
 */
declare const __DECK_BENCH__: boolean;

/**
 * True on a dev server and in a staging build; false in a production build. Decides whether STAGING_ONLY_GAMES are listed and
 * can be hosted. Their rules stay registered either way, so a room that already exists still loads.
 */
declare const __STAGING_GAMES__: boolean;

/** A hash of the Miners card art in a build, empty on a dev server (see vite.config.ts). */
declare const __MINES_ART__: string;
