import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { cloudflare } from '@cloudflare/vite-plugin';

/** A short hash of the Miners card art, so changed art gets new URLs (see artOf in src/games/mines/rules/cards.ts). */
function artHash(dir: string) {
  const h = createHash('sha256');
  for (const f of (readdirSync(dir, { recursive: true }) as string[]).sort()) {
    const p = join(dir, f);
    if (statSync(p).isFile()) h.update(f).update(readFileSync(p));
  }
  return h.digest('hex').slice(0, 10);
}

const noBench = fileURLToPath(new URL('./src/games/deckbench/off.ts', import.meta.url));

export default defineConfig(({ command, mode }) => ({
  plugins: [svelte(), cloudflare()],
  // The deck bench exists only on a dev server started with --mode bench, never in a build.
  // STAGING_ONLY_GAMES (Dead Drop, Apex, Hold'em) are offered on the dev server and in staging builds only, not in production (see src/shared/bench.d.ts).
  define: {
    __DECK_BENCH__: JSON.stringify(command === 'serve' && mode === 'bench'),
    // Builds only: tests and the dev server keep bare art paths.
    __MINES_ART__: JSON.stringify(command === 'build' ? artHash('public/art/mines') : ''),
    __STAGING_GAMES__: JSON.stringify(command === 'serve' || process.env.CLOUDFLARE_ENV === 'staging'),
  },
  // The flag removes the bench's branches; its module has top-level calls, so it must be swapped out to leave too.
  resolve: { alias: command === 'build' ? [{ find: './deckbench', replacement: noBench }] : [] },
  build: { target: 'es2022', cssMinify: true },
}));
