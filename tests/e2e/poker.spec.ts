import { expect, test, type Page } from '@playwright/test';
import { DESKTOP, newPlayer, PHONE, type Player, openGame } from './helpers';

const shot = async (p: Page, name: string) => {
  if (process.env.SC_SHOTS) await p.screenshot({ path: `${process.env.SC_SHOTS}/${name}.png` });
};

/** No frame may carry another player's hole cards, the deck or the generator (PK-PRIV1). */
function assertNoLeaks(p: Player) {
  let seen = 0;
  for (const f of p.frames as { t?: string; room?: { game?: Record<string, unknown> } }[]) {
    const g = f.room?.game;
    if (f.t !== 'room' || !g) continue;
    seen++;
    for (const k of ['deck', 'rng', 'seed', 'seats']) expect(g[k], `${k} must not be sent`).toBeUndefined();
    for (const x of g.players as { hole?: unknown; shown: unknown }[]) {
      expect(x.hole).toBeUndefined();
      if (g.phase !== 'between') expect(x.shown).toBeNull();
    }
  }
  expect(seen).toBeGreaterThan(0);
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  // Every seat sits wholly inside the window.
  const out = await page.evaluate(() =>
    [...document.querySelectorAll('.pk-table .seat')].filter((s) => {
      const r = s.getBoundingClientRect();
      return r.left < -1 || r.right > window.innerWidth + 1;
    }).length,
  );
  expect(out).toBe(0);
}

/** Face-up cards at another player's seat are only allowed after a showdown. */
async function noFacesAtSeats(page: Page) {
  if (await page.locator('.status', { hasText: /win|Pot|pot|Showdown/ }).count()) return;
  expect(await page.locator('.seat:not(.me) .pk-card .face').count()).toBe(0);
}

/** Whoever has a move takes the cheapest one: check, else call. */
async function step(players: Player[]) {
  for (const p of players) {
    const moves = p.page.getByRole('group', { name: 'Your move' });
    if (!(await moves.isVisible())) continue;
    const b = moves.getByRole('button', { name: /^(Check|Call)/ });
    await b.click();
    await expect(b).toHaveCount(0, { timeout: 10_000 }).catch(() => {});
    return true;
  }
  return false;
}

async function host(name: string, page: Page, bots: boolean) {
  await page.goto('/');
  await openGame(page, 'Hold’em');
  await page.fill('#name', name);
  await page.getByRole('button', { name: bots ? /Practise with bots/ : 'Create room' }).click();
  await page.waitForURL(/\/r\/[A-Z0-9]{6}$/);
  return page.url().split('/').pop()!;
}

test('two people play hands through the UI: legal buttons only, raise-to wording, no leaked cards', async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const a = await newPlayer(browser, 'Ana', DESKTOP);
  const b = await newPlayer(browser, 'Ben', PHONE);
  const code = await host('Ana', a.page, false);
  await b.page.goto(`/r/${code}`);
  await b.page.fill('#jname', 'Ben');
  await b.page.getByRole('button', { name: 'Take a seat' }).click();
  await expect(b.page.getByText('Ben (you)')).toBeVisible({ timeout: 15_000 });
  await a.page.getByRole('button', { name: 'Start the game' }).click();
  for (const p of [a, b]) await expect(p.page.locator('.pk-table')).toBeVisible();

  // Heads-up: the button posts the small blind and acts first preflop (PK-BTN2).
  const first = await expect
    .poll(async () => {
      for (const p of [a, b]) if (await p.page.getByRole('group', { name: 'Your move' }).isVisible()) return p.name;
      return null;
    })
    .not.toBeNull()
    .then(async () => ((await a.page.getByRole('group', { name: 'Your move' }).isVisible()) ? a : b));
  const moves = first.page.getByRole('group', { name: 'Your move' });
  await expect(moves.getByRole('button', { name: 'Fold' })).toBeVisible();
  await expect(moves.getByRole('button', { name: 'Call 5' })).toBeVisible();
  // The raise button names the total and, separately, what it adds.
  const raise = moves.locator('.raise');
  await expect(raise).toContainText('Raise to 20');
  await expect(raise).toContainText('adds 15');
  await moves.getByRole('button', { name: 'Pot', exact: true }).click();
  await expect(raise).toContainText('Raise to 30');
  await first.page.locator('#pk-to').fill('55');
  await expect(raise).toContainText('adds 50');
  await shot(first.page, 'poker-controls');
  await raise.click();
  await expect(moves).toHaveCount(0);
  await expect(first.page.locator('.seat.me .stack')).toHaveText('945');

  // Play on by checking and calling until a few hands have been dealt.
  const deadline = Date.now() + 2 * 60_000;
  while ((await a.page.locator('.top .sub').innerText()).match(/hand (\d+)/)?.[1] !== '4') {
    if (Date.now() > deadline) throw new Error('hands stalled');
    await noFacesAtSeats(a.page);
    await noFacesAtSeats(b.page);
    if (await a.page.locator('.seat:not(.me) .pk-card .face').count()) await shot(a.page, 'poker-showdown');
    if (!(await step([a, b]))) await a.page.waitForTimeout(200);
  }
  // Chips are conserved in every view sent: 2,000 between two people.
  for (const f of a.frames as { t?: string; room?: { game?: { pot: number; players: { stack: number; street: number }[] } } }[]) {
    const g = f.room?.game;
    if (f.t === 'room' && g) expect(g.players.reduce((n, x) => n + x.stack + x.street, g.pot)).toBe(2000);
  }
  for (const p of [a, b]) {
    await noOverflow(p.page);
    assertNoLeaks(p);
    expect(p.errors).toEqual([]);
  }
  await b.page.getByRole('button', { name: 'History' }).click();
  await expect(b.page.locator('.history li').first()).toBeVisible();
});

for (const [label, opts] of [
  ['phone', PHONE],
  ['desktop', DESKTOP],
] as const) {
  test(`eight seats fit the ${label} table in both felts`, async ({ browser }) => {
    test.setTimeout(2 * 60_000);
    const p = await newPlayer(browser, 'Ana', opts);
    await host('Ana', p.page, true);
    const add = p.page.getByRole('button', { name: /Add a bot/ });
    for (let i = 0; i < 6; i++) await add.click();
    await p.page.getByRole('button', { name: 'Start the game' }).click();
    await expect(p.page.locator('.pk-table .seat')).toHaveCount(8);
    await expect(p.page.locator('.hole .pk-card')).toHaveCount(2);
    await noOverflow(p.page);
    await noFacesAtSeats(p.page);
    await shot(p.page, `poker-8-${label}-forest`);

    // The felt is a per-device choice from the settings menu; it survives a reload.
    await p.page.getByRole('button', { name: 'Settings', exact: true }).click();
    await p.page.getByRole('radio', { name: 'Graphite' }).click();
    await expect(p.page.locator('.pk-table')).toHaveAttribute('data-felt', 'graphite');
    await p.page.keyboard.press('Escape');
    await p.page.reload();
    await expect(p.page.locator('.pk-table')).toHaveAttribute('data-felt', 'graphite');
    await noOverflow(p.page);
    await shot(p.page, `poker-8-${label}-graphite`);
    assertNoLeaks(p);
    expect(p.errors).toEqual([]);
  });
}
