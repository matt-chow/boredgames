// Miners & Saboteurs painted card faces: tunnels, destinations, actions, roles, rewards and card backs.
//
//   node scripts/art/mines-paint.mjs generate <workdir> [kind,...]  tunnels: queue prompts on AI Horde one at a time,
//                                                                   skipping files already in <workdir>
//   node scripts/art/mines-paint.mjs paint [kind|group,...] [--ref kind,...] [--n 4]
//                                                                   roles, actions, backs, rewards: paint with Codex into
//                                                                   .art/mines/raw/<kind>.vN.png; --ref attaches the newest
//                                                                   painting of each kind as a style reference
//   node scripts/art/mines-paint.mjs build [workdir]                frame, resize and encode the picks into public/art/mines
//                                                                   and write the manifest; a face with no source keeps
//                                                                   the shipped file; fails if a tunnel's painted
//                                                                   openings disagree with its links (MS-ART2)
//
// Tunnels are not left to the model: each one starts from a layout drawn here from the card's own links (the same
// data the rules use), which the model repaints at moderate strength. The build then measures every edge of the
// finished picture. Images come from the Deliberate checkpoint (CreativeML OpenRAIL-M) on AI Horde's free anonymous
// tier, from text prompts and these layouts only: no reference images, artist names or third-party pictures. The other
// faces come from Codex's image tool on the owner's ChatGPT plan, with only this set's own faces as references. See
// docs/ASSETS.md and docs/MINES_ART.md.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { paint } from './codex.mjs';
import { ACTION, CLASSIC_DECK, ENTRANCE, GOALS, ROLE, TUNNEL } from '../../src/games/mines/rules/cards.ts';

const STYLE = 'european ligne claire comic book illustration, clean even black ink outlines, flat colours with soft cel shading, warm earthy palette of sandstone, ochre, moss green and slate blue, warm lantern light, whimsical fantasy adventure, crisp detailed linework';
const AVOID = 'text, letters, words, numbers, watermark, signature, logo, speech bubble, panel border, frame, photo, photorealistic, 3d render, blurry, deformed, extra fingers, extra limbs, mutated hands, neon, glossy, nsfw, nude';

// ---- Tunnel layouts --------------------------------------------------------------------------------------------------

const GW = 384;
const GH = 576;
const CX = GW / 2;
const CY = GH / 2;
const PT = { N: [CX, 0], E: [GW, CY], S: [CX, GH], W: [0, CY] };
const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
const INK = '#2a1d14';

function rand(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The route a group of joined edges takes: as in scripts/art/mines.mjs, so both views agree. */
function routeOf(group) {
  const [a, b] = group;
  if (group.length === 1) {
    const [x, y] = PT[a];
    const mid = [x + (CX - x) * 0.5, y + (CY - y) * 0.5];
    return { d: `M${x} ${y}L${mid.join(' ')}`, mid, stub: true };
  }
  if (group.length === 2 && OPP[a] === b) return { d: `M${PT[a].join(' ')}L${PT[b].join(' ')}`, mid: [CX, CY] };
  if (group.length === 2) {
    const [ax, ay] = PT[a], [bx, by] = PT[b];
    return { d: `M${ax} ${ay}Q${CX} ${CY} ${bx} ${by}`, mid: [ax / 4 + CX / 2 + bx / 4, ay / 4 + CY / 2 + by / 4] };
  }
  return { d: group.map((e) => `M${PT[e].join(' ')}L${CX} ${CY}`).join(''), mid: [CX, CY] };
}

const stroke = (d, colour, w, extra = '') => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linejoin="round" ${extra.includes('linecap') ? extra : `stroke-linecap="square" ${extra}`}/>`;
const blob = (x, y, s, r, fill) => {
  const pts = Array.from({ length: 7 }, (_, k) => [x + Math.cos(k * 0.9 + r()) * s, y + Math.sin(k * 0.9 + r()) * s * 0.8].map((v) => v.toFixed(1)).join(','));
  return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
};

/** Every layer of one route: ink walls, floor, sleepers, rails. */
function shaft(d, half) {
  return [stroke(d, INK, half * 2 + 12), stroke(d, '#cfa46a', half * 2), stroke(d, '#a87d4b', half * 2 - 26), stroke(d, '#6e4a2a', half * 1.1, 'stroke-dasharray="12 22" stroke-linecap="butt"'), stroke(d, '#8b9094', half * 0.78, 'stroke-linecap="butt"'), stroke(d, '#a87d4b', half * 0.62, 'stroke-linecap="butt"')];
}

function rubble(x, y, seed) {
  const r = rand(seed);
  return Array.from({ length: 11 }, (_, i) => blob(x + (r() - 0.5) * 100, y + (r() - 0.5) * 90, 18 + r() * 16, r, i % 2 ? '#8a8178' : '#6a625b')).join('');
}

/** A timber frame across each opening, near the card's edge. */
function frames(edges, half) {
  return edges.map((e) => {
    const v = e === 'N' || e === 'S';
    const d = e === 'N' || e === 'W' ? 16 : (v ? GH : GW) - 36;
    const box = v ? [CX - half - 14, d, half * 2 + 28, 20] : [d, CY - half - 14, 20, half * 2 + 28];
    return `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="#9a6b3c" stroke="${INK}" stroke-width="3"/>`;
  }).join('');
}

const crystals = (x, y) =>
  [[0, 0, 1.6], [-40, 22, 1.1], [36, 24, 1]].map(([dx, dy, s]) => `<polygon points="${[[0, -40], [16, -8], [9, 28], [-11, 28], [-16, -6]].map(([px, py]) => [x + dx + px * s, y + dy + py * s].join(',')).join(' ')}" fill="#6fc7c4" stroke="#163f3e" stroke-width="3"/><polygon points="${[[0, -40], [16, -8], [0, 0]].map(([px, py]) => [x + dx + px * s, y + dy + py * s].join(',')).join(' ')}" fill="#d5f3f2"/>`).join('');

function ladder(x, y) {
  let out = `<circle cx="${x}" cy="${y}" r="62" fill="#ffe7a6" opacity=".35"/><rect x="${x - 40}" y="${y - 40}" width="80" height="80" fill="#1d150f" stroke="${INK}" stroke-width="4"/>`;
  out += `<rect x="${x - 30}" y="${y - 52}" width="10" height="104" fill="#c08a4c" stroke="${INK}" stroke-width="3"/><rect x="${x + 20}" y="${y - 52}" width="10" height="104" fill="#c08a4c" stroke="${INK}" stroke-width="3"/>`;
  for (let i = 0; i < 5; i++) out += `<rect x="${x - 22}" y="${y - 40 + i * 20}" width="44" height="7" fill="#d9a35f" stroke="${INK}" stroke-width="2"/>`;
  return out;
}

function door(x, y, colour, vertical) {
  const [w, h] = vertical ? [140, 34] : [34, 140];
  let out = `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4" fill="${colour}" stroke="${INK}" stroke-width="4"/>`;
  for (let i = 1; i < 4; i++) out += vertical ? `<line x1="${x - w / 2 + (i * w) / 4}" y1="${y - h / 2}" x2="${x - w / 2 + (i * w) / 4}" y2="${y + h / 2}" stroke="${INK}" stroke-width="2" opacity=".6"/>` : `<line x1="${x - w / 2}" y1="${y - h / 2 + (i * h) / 4}" x2="${x + w / 2}" y2="${y - h / 2 + (i * h) / 4}" stroke="${INK}" stroke-width="2" opacity=".6"/>`;
  return out + `<circle cx="${x}" cy="${y}" r="9" fill="#c9a24a" stroke="${INK}" stroke-width="3"/>`;
}

const nuggets = (x, y, n, s) =>
  Array.from({ length: n }, (_, i) => {
    const dx = [0, -40, 40, -20, 22, -50, 50][i] * s, dy = [0, 18, 18, -26, -26, -14, -10][i] * s;
    return `<ellipse cx="${x + dx}" cy="${y + dy}" rx="${26 * s}" ry="${20 * s}" fill="#e0ac3c" stroke="#5c3d0c" stroke-width="3"/><ellipse cx="${x + dx - 7 * s}" cy="${y + dy - 7 * s}" rx="${9 * s}" ry="${5 * s}" fill="#f8dc8c"/>`;
  }).join('');

/** The layout a tunnel is painted from. Openings come only from def.links. */
export function layout(def) {
  const r = rand(def.kind);
  const twins = def.links.length > 1 && def.links.every((g) => g.length === 2) && def.kind !== 'overpass';
  const half = twins ? 50 : 62;
  let body = `<rect width="${GW}" height="${GH}" fill="#5b4636"/>`;
  for (let i = 0; i < 26; i++) body += blob(r() * GW, r() * GH, 22 + r() * 34, r, r() < 0.5 ? '#6c5641' : '#4c3a2d');
  body += `<radialGradient id="lamp"><stop offset="0" stop-color="#ffd27a" stop-opacity=".45"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient><circle cx="${CX}" cy="${CY}" r="220" fill="url(#lamp)"/>`;
  const routes = def.links.map(routeOf);
  if (def.kind === 'overpass') {
    // The lower shaft darkens only in the bridge's shadow, so its own openings still read as open.
    body += shaft(routes[0].d, half).join('') + `<rect x="${CX - half - 6}" y="${CY - half - 40}" width="${half * 2 + 12}" height="${half * 2 + 80}" fill="#000" opacity=".4"/>`;
    body += shaft(routes[1].d, half).join('');
    for (let x = 30; x < GW; x += 30) body += `<rect x="${x}" y="${CY - half}" width="20" height="${half * 2}" fill="#b07f48" stroke="${INK}" stroke-width="3"/>`;
  } else {
    const layers = routes.map((rt) => shaft(rt.d, half));
    for (let k = 0; k < layers[0].length; k++) body += layers.map((l) => l[k]).join('');
  }
  routes.forEach((rt, i) => rt.stub && (body += rubble(...rt.mid, def.kind + i)));
  if (def.links.length > 1 && def.links.every((g) => g.length === 1)) body += rubble(CX, CY, def.kind + 'mid');
  body += frames(def.links.flat(), half);
  const mid = routes[0].mid;
  const edges = def.links.flat();
  if (def.door) body += door(mid[0], mid[1], def.door === 'green' ? '#3f8a3a' : '#2f63a8', routes[0].d.includes('Q') ? !edges.includes('N') : edges.includes('N'));
  if (def.ladder) body += ladder(...(def.kind === 'entrance' ? [CX, CY] : mid));
  if (def.crystals) body += crystals(edges.includes('E') ? 84 : 300, edges.includes('N') ? 470 : 110);
  if (def.kind === 'gold') body += nuggets(CX, CY, 7, 1.15);
  if (def.kind.startsWith('coal')) body += Array.from({ length: 6 }, (_, i) => blob(CX + [-30, 26, 0, -48, 44, 4][i] + (def.kind === 'coalR' ? 24 : -24), CY + 24 + [0, 8, -28, 30, 34, 40][i], 22, r, i % 2 ? '#1d1b1a' : '#3b3836')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${GW}" height="${GH}">${body}</svg>`;
}

// ---- Prompts -----------------------------------------------------------------------------------------------------

const MINE = 'overhead view looking straight down on a game board tile of underground mine tunnels carved through dark boulders, sandy tunnel floor with wooden sleepers and iron mine-cart rails, timber beams, warm lantern glow';
const TUNNEL_EXTRA = {
  gold: 'a glittering heap of gold nuggets at the crossing, sparkles',
  coalL: 'a pile of black coal lumps on the tunnel floor', coalR: 'a pile of black coal lumps on the tunnel floor',
  entrance: 'a wooden ladder rising out of a square shaft toward daylight',
};
const tunnelPrompt = (def) => {
  const extra = TUNNEL_EXTRA[def.kind] ?? (def.door ? `a sturdy ${def.door} painted wooden gate with iron studs across the tunnel` : def.ladder ? 'a wooden ladder rising out of a square shaft' : def.crystals ? 'a large cluster of sharp teal quartz crystals growing out of the rock' : def.kind === 'overpass' ? 'a wooden plank bridge carrying one tunnel over the other' : def.links.some((g) => g.length === 1) ? 'tunnels blocked by heaps of grey fallen rubble stones' : '');
  return `${MINE}${extra ? `, ${extra}` : ''}, ${STYLE} ### ${AVOID}, people, person, perspective, horizon, sky`;
};

// ---- Card faces --------------------------------------------------------------------------------------------------
//
// Roles, actions, backs and rewards are painted with Codex (scripts/art/codex.mjs) from one shared look, with accepted
// faces from this set attached as style references, so the whole set reads as one family. Tunnels stay on the layout-
// guided pipeline above, because their openings must follow the card's links.

const LOOK = 'European ligne claire comic illustration for a whimsical fantasy mining card game. Clean, even-weight black ink outlines around every shape, flat colour fills with one soft cel-shading step, no airbrushed gradients and no painterly texture. Warm earthy palette: sandstone #D9B98A, ochre gold #E0AC3C, moss green #4C8A3E, slate blue #3C679C, rust red #A8432C, teal #3F7A74, deep brown #2E2219. Warm light from the upper left. Light, slightly comic tone, with simple bold shapes that still read when the card is only 56 pixels wide.';
const NOPE = 'Avoid: any text, letters, numbers, logos, signatures, watermarks, panel borders, frames or speech bubbles; photorealism, 3D render, neon colours, extra fingers or limbs, cropped figures, sky or outdoor landscape.';
const FRAME = {
  role: (s) => `Portrait 2:3 card illustration of one full-body character, the whole figure visible from hat to boots with a little floor below the boots, centred, standing in a mine tunnel. The rough rock walls and timber supports behind are simple and a little darker than the figure. The bottom twelfth stays plain floor. Character: ${s}.`,
  action: (s) => `Portrait 2:3 card illustration of one small centred scene in a dark mine with rough rock walls and timber beams. The top tenth, the top-right corner and the bottom twelfth stay plain background, because the card's bands and badges cover them. No lantern or lamp unless the scene names one. Scene: ${s}.`,
  back: (s) => `Portrait 2:3 card back: ${s}. Symmetrical left to right and top to bottom, filling the picture edge to edge, with a plain deep brown margin around the edge for a thin gold border. No figures.`,
  reward: (s) => `Portrait 2:3 card illustration of a centred still life on a dark rock ledge in a mine. The bottom eighth stays plain dark rock, because a band covers it. Subject: ${s}.`,
};
const FACES = {
  role: {
    miner: 'a cheerful stout dwarvish miner with a bushy moustache, brass helmet with a little lamp, leather apron and rolled sleeves, pickaxe over one shoulder, sturdy boots',
    saboteur: 'a sly lanky miner with a crooked grin, black scarf over the chin and a black flat cap, sneaking on tiptoe with a small powder keg with a lit fuse under one arm',
    green: 'a determined young miner in a moss green jacket, green cap and green neckerchief, gripping a pickaxe with both hands, sturdy boots',
    blue: 'a confident young woman miner in a slate blue jacket and blue cap, long braid, shovel over her shoulder, sturdy boots',
    foreman: 'a big burly stern old mine foreman with grey mutton chop whiskers, brown waistcoat and bowler hat, rolled plans under one arm, pointing ahead',
    opportunist: 'a shifty grinning prospector in a patched maroon coat, many pouches and trinkets hanging from the belt, holding up a gold nugget',
    seeker: 'an eager woman geologist in a wide-brimmed hat and round spectacles, holding up a glowing teal crystal, rock hammer at her belt, satchel',
  },
  action: {
    breakPick: 'a pickaxe snapped in two, the splintered wooden handle and the iron head lying apart on the rocky floor',
    breakLamp: 'a dented brass lantern lying on its side on the rocky floor, its glass cracked and its flame out, a thin curl of smoke',
    breakCart: 'an overturned wooden mine cart lying on its side beside iron rails, one wheel broken off, spilled rocks',
    fixPick: 'a cheerful miner fitting a new wooden handle onto a pickaxe head at a workbench',
    fixLamp: 'a smiling miner striking a match to light a brass lantern held in the other hand',
    fixCart: 'a miner hammering a new wheel onto a wooden mine cart',
    fixPickLamp: 'a pickaxe and a brass lantern lying side by side on a wooden workbench with a hammer and pliers',
    fixPickCart: 'a pickaxe and a wooden cart wheel lying side by side on a wooden workbench with a hammer and pliers',
    fixLampCart: 'a brass lantern and a wooden cart wheel lying side by side on a wooden workbench with a hammer and pliers',
    survey: 'a miner studying a hand-drawn map of tunnels unrolled on a crate',
    caveIn: 'a cave-in: big boulders crashing down from the tunnel roof, broken timber beams, a dust cloud and a rubble pile',
    theft: 'a sneaky thief in a black mask and scarf running away on tiptoe with a sack of gold, nuggets dropping behind',
    guard: 'an iron-bound wooden strongbox with a heavy padlock on a rocky ledge, gold nuggets glinting through the gap of the lid',
    swapHands: 'two miners trading leather satchels with each other, wary smiles',
    inspect: 'two miners face to face, one peering through a magnifying glass at the other, who sweats nervously',
    swapRole: 'a miner holding up two different brass badges, one in each hand, with a sly wink',
    trap: 'a worried miner locked behind iron bars set across a mine tunnel, gripping the bars',
    free: 'a miner hauling on a rope to pull a trapped friend up out of a pit',
  },
  // One back for every mine card, the destinations included, so a face-down destination gives nothing away.
  back: {
    cardBack: 'the back of every mine card: two crossed pickaxes over a brass mining lantern in a round medallion at the centre, interlaced copper and sandstone ornament on deep brown',
    roleBack: 'the back of every role card: a brass miner helmet with a small star in a round medallion at the centre, interlaced copper and slate blue ornament on deep brown',
  },
  reward: {
    reward1: 'a single gold nugget, sparkling',
    reward2: 'a small open leather pouch spilling a few shiny gold nuggets',
    reward3: 'a wooden mine cart heaped high with gold nuggets on a short length of iron rail, sparkling',
  },
};

// crystalN's short stub washed out at 0.5 (seeds 7 and 23), so it keeps more of its layout.
const STRENGTH = { crystalN: 0.4 };
const PAINTED_TUNNELS = [...Object.keys(TUNNEL), 'entrance', 'gold', 'coalL', 'coalR'];
const defOf = (k) => TUNNEL[k] ?? GOALS[k] ?? (k === 'entrance' ? ENTRANCE : null);

/** Every painted face: its job and how the build frames it. */
export const PAINTED = [
  ...PAINTED_TUNNELS.map((k) => ({ kind: k, group: 'tunnel', prompt: tunnelPrompt(defOf(k)), strength: STRENGTH[k] ?? 0.5 })),
  ...Object.entries(FACES).flatMap(([group, faces]) => Object.entries(faces).map(([kind, s]) => ({ kind, group, prompt: `${LOOK}\n\n${FRAME[group](s)}\n\n${NOPE}` }))),
];

/** Tunnel seeds tried, and the seed picked for a tunnel after looking at them. */
const SEEDS = { tunnel: [7] };
const PICKS = { crystalN: 41, deadCross: 59, deadL: 23, ladderV: 23, deadV: 23 };

// ---- Generation --------------------------------------------------------------------------------------------------

const RAW = '.art/mines/raw';
/** The newest Codex attempt at a face (<kind>.vN.png); delete a file to reject it. */
const latest = (kind) => {
  const n = existsSync(RAW) ? Math.max(0, ...readdirSync(RAW).map((f) => Number(f.match(new RegExp(`^${kind}\\.v(\\d+)\\.png$`))?.[1] ?? 0))) : 0;
  return n ? join(RAW, `${kind}.v${n}.png`) : null;
};

function codex(list, refKinds, n) {
  mkdirSync(RAW, { recursive: true });
  const refs = refKinds.map((k) => latest(k) ?? (() => { throw new Error(`Reference ${k} has no painting`); })());
  const faces = PAINTED.filter((p) => p.group !== 'tunnel' && (!list || list.includes(p.kind) || list.includes(p.group)));
  for (let i = 0; i < faces.length; i += n) {
    const batch = faces.slice(i, i + n);
    console.log(`Painting ${batch.map((p) => p.kind).join(', ')}…`);
    for (const [kind, src] of paint(batch.map((p) => [p.kind, p.prompt]), refs)) {
      const v = Number(latest(kind)?.match(/\.v(\d+)\.png$/)[1] ?? 0) + 1;
      copyFileSync(src, join(RAW, `${kind}.v${v}.png`));
      console.log(`  ${kind} → ${RAW}/${kind}.v${v}.png`);
    }
  }
}

const HEAD = { apikey: '0000000000', 'Client-Agent': 'boredgames-art:1.0:anon', 'Content-Type': 'application/json' };
const wait = (ms) => new Promise((f) => setTimeout(f, ms));

async function horde({ prompt, seed, source, strength }) {
  const params = { width: GW, height: GH, steps: 28, cfg_scale: 7, sampler_name: 'k_dpmpp_2m', karras: true, seed: String(seed), n: 1 };
  const body = { prompt, params, models: ['Deliberate'], nsfw: false, censor_nsfw: true, r2: true, shared: false, slow_workers: true };
  if (source) Object.assign(params, { denoising_strength: strength }), Object.assign(body, { source_image: source, source_processing: 'img2img' });
  const r = await (await fetch('https://aihorde.net/api/v2/generate/async', { method: 'POST', headers: HEAD, body: JSON.stringify(body) })).json();
  if (!r.id) throw new Error(JSON.stringify(r));
  for (;;) {
    await wait(6000);
    const c = await (await fetch(`https://aihorde.net/api/v2/generate/check/${r.id}`, { headers: HEAD })).json();
    if (c.faulted) throw new Error('faulted');
    if (c.done) break;
  }
  const g = (await (await fetch(`https://aihorde.net/api/v2/generate/status/${r.id}`, { headers: HEAD })).json()).generations?.[0];
  if (!g || g.censored) throw new Error('no image');
  return Buffer.from(await (await fetch(g.img)).arrayBuffer());
}

async function generate(dir, only) {
  mkdirSync(dir, { recursive: true });
  for (const p of PAINTED.filter((p) => p.group === 'tunnel' && (!only || only.includes(p.kind)))) {
    const source = (await sharp(Buffer.from(layout(defOf(p.kind)))).webp({ quality: 95 }).toBuffer()).toString('base64');
    for (const seed of PICKS[p.kind] ? [PICKS[p.kind]] : SEEDS.tunnel) {
      const out = join(dir, `${p.kind}-${seed}.webp`);
      if (existsSync(out)) continue;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          writeFileSync(out, await horde({ ...p, seed, source }));
          console.log('saved', out);
          break;
        } catch (e) {
          console.log(p.kind, seed, 'failed', String(e).slice(0, 200));
          await wait(5000);
        }
      }
    }
  }
}

// ---- Build -------------------------------------------------------------------------------------------------------

/** The card at 2x its 120 by 180 tabletop size: sharp in the hand fan and on a zoomed board. */
const W = 240;
const H = 360;
const BAND = { break: '#a8432c', fix: '#3f7a74', survey: '#8a6a2c', caveIn: '#5a4a3e', expanded: '#6a3d63' };
const ROLE_TINT = { miner: '#e0ac3c', saboteur: '#a8432c', green: '#4c8a3e', blue: '#3c679c', foreman: '#8a7a5a', opportunist: '#7a3c2c', seeker: '#3f7a74' };
const TOOL_FILE = { pick: 'toolPick', lamp: 'toolLamp', cart: 'toolCart' };
const bandOf = (k) => (k.startsWith('break') ? BAND.break : k.startsWith('fix') ? BAND.fix : BAND[k] ?? BAND.expanded);

/** Mean brightness of a box of a raw greyscale image. */
function lum(px, w, x0, y0, bw, bh) {
  let s = 0;
  for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) s += px[y * w + x];
  return s / (bw * bh);
}

/**
 * MS-ART2: which edges of a painted tunnel read as open. Just inside each edge, the midpoint (where a tunnel meets
 * its neighbour) is compared with the rock either side of it along the same edge: a tunnel floor is clearly brighter.
 */
export async function openings(input) {
  const { data, info } = await sharp(input).resize(W, H).greyscale().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, d = 3, len = 30, deep = 6, off = 85;
  const box = (e, shift) =>
    e === 'N' ? [W / 2 - len / 2 + shift, d, len, deep] : e === 'S' ? [W / 2 - len / 2 + shift, H - d - deep, len, deep] : e === 'W' ? [d, H / 2 - len / 2 + shift, deep, len] : [W - d - deep, H / 2 - len / 2 + shift, deep, len];
  const lift = Object.fromEntries(['N', 'E', 'S', 'W'].map((e) => [e, lum(data, w, ...box(e, 0)) - (lum(data, w, ...box(e, -off)) + lum(data, w, ...box(e, off))) / 2]));
  return { lift, open: Object.keys(lift).filter((e) => lift[e] > 35).sort() };
}

const roundMask = Buffer.from(`<svg width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="14" fill="#fff"/></svg>`);
const border = (extra = '') => Buffer.from(`<svg width="${W}" height="${H}">${extra}<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="12.5" fill="none" stroke="#1a120c" stroke-width="4"/></svg>`);

/**
 * What an action does, as a big badge across the top right: a cream disc ringed in the action's band colour, holding
 * the tool with a red cross (break) or a teal tick (fix), or a glyph of its own. Bold ink shapes in a 96 box, so the
 * badge still reads when the card is small in the hand.
 */
const CREAM = '#efe3c8';
const st = (w, c = INK) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const ink = (w = 4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;
const arrowHead = (x, y, deg) => `<path d="M-9 -9L0 0L-9 9" transform="translate(${x} ${y}) rotate(${deg})" ${st(7)}/>`;
const GLYPH = {
  // Look at a hidden destination.
  survey: `<path d="M12 48Q48 14 84 48Q48 82 12 48Z" fill="#fff8e6" ${ink(6)}/><circle cx="48" cy="48" r="15" fill="#e0ac3c" ${ink(4)}/><circle cx="48" cy="48" r="6" fill="${INK}"/>`,
  // Rock comes down on a tunnel.
  caveIn: `<path d="M48 10V34" ${st(8)}/>${arrowHead(48, 37, 90)}<ellipse cx="31" cy="66" rx="16" ry="12" fill="#8d9296" ${ink()}/><ellipse cx="64" cy="67" rx="16" ry="12" fill="#8d9296" ${ink()}/><ellipse cx="48" cy="52" rx="13" ry="10" fill="#c3c7ca" ${ink()}/>`,
  // A coin taken away.
  theft: `<circle cx="36" cy="60" r="21" fill="#e0ac3c" ${ink(5)}/><circle cx="36" cy="60" r="12" fill="none" stroke="#6e4c12" stroke-width="3.5"/><path d="M48 34Q58 16 78 18" ${st(8)}/>${arrowHead(80, 18, 0)}`,
  // A lock against the Pickpocket.
  guard: `<path d="M33 46V34A15 15 0 0 1 63 34V46" ${st(9)}/><rect x="24" y="44" width="48" height="38" rx="6" fill="#e0ac3c" ${ink(5)}/><circle cx="48" cy="59" r="6" fill="${INK}"/><path d="M48 62V72" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  // Two hands of cards change places.
  swapHands: `<rect x="16" y="32" width="26" height="36" rx="4" fill="#e2d1ac" ${ink()}/><rect x="54" y="32" width="26" height="36" rx="4" fill="#3c679c" ${ink()}/><path d="M28 24Q48 6 68 22" ${st(7)}/>${arrowHead(70, 24, 45)}<path d="M68 76Q48 92 28 78" ${st(7)}/>${arrowHead(26, 76, 225)}`,
  // Look at a player's role.
  inspect: `<path d="M56 56L80 80" ${st(16)}/><path d="M56 56L80 80" ${st(10, '#a0743f')}/><circle cx="40" cy="40" r="22" fill="#9cc3e6" ${ink(8)}/><path d="M28 34A13 13 0 0 1 38 25" ${st(4, '#fff')}/>`,
  // A role badge exchanged for another.
  swapRole: `<path d="M48 26L54.5 40.5L70 42L58.3 52.4L61.8 68L48 60L34.2 68L37.7 52.4L26 42L41.5 40.5Z" fill="#e0ac3c" ${ink(4)}/><path d="M16 54A32 32 0 1 0 26 24" ${st(7)}/>${arrowHead(27, 23, 225)}`,
  // Bars across a player.
  trap: `<rect x="16" y="16" width="64" height="64" rx="4" fill="#5a4a3e" ${ink(5)}/>${[30, 43, 56, 69].map((x) => `<path d="M${x - 2} 16V80" ${st(7)}/>`).join('')}<path d="M16 34H80M16 62H80" ${st(6)}/>`,
  // A rope pulls a player up and out.
  free: `<ellipse cx="48" cy="68" rx="26" ry="13" ${st(11)}/><ellipse cx="48" cy="68" rx="26" ry="13" ${st(6, '#c9a36a')}/><path d="M48 58V20" ${st(8)}/>${arrowHead(48, 16, -90)}`,
};
const TOOL = {
  pick: `<path d="M58 34L22 76" ${st(14)}/><path d="M58 34L22 76" ${st(8, '#a0743f')}/><path d="M22 34Q46 10 78 30Q58 24 50 26Q34 26 22 34Z" fill="#8d9296" ${ink(5)}/>`,
  lamp: `<path d="M38 26Q48 10 58 26" ${st(5)}/><path d="M30 34H66L60 24H36Z" fill="#e0ac3c" ${ink(4)}/><rect x="32" y="34" width="32" height="38" rx="4" fill="#ffd77a" ${ink(5)}/><path d="M48 42Q56 54 48 64Q40 54 48 42Z" fill="#e8742c" ${ink(2.5)}/><rect x="28" y="72" width="40" height="8" rx="2" fill="#e0ac3c" ${ink(4)}/>`,
  cart: `<path d="M24 38L36 26L46 34L58 24L70 36Z" fill="#e0ac3c" ${ink(3.5)}/><path d="M14 36H82L74 66H22Z" fill="#a0743f" ${ink(5)}/><path d="M18 46H78" ${st(3.5)}/><circle cx="34" cy="70" r="9" fill="#8d9296" ${ink(4.5)}/><circle cx="62" cy="70" r="9" fill="#8d9296" ${ink(4.5)}/>`,
};
const PIP = {
  break: `<circle cx="73" cy="73" r="20" fill="#a8432c" ${ink(4)}/><path d="M65 65L81 81M81 65L65 81" ${st(7, CREAM)}/>`,
  fix: `<circle cx="73" cy="73" r="20" fill="#3f7a74" ${ink(4)}/><path d="M63 73L70 80L83 66" ${st(7, CREAM)}/>`,
};
const disc = (ring, body, pip = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><circle cx="48" cy="48" r="45" fill="${CREAM}" stroke="${ring}" stroke-width="5"/><circle cx="48" cy="48" r="47" fill="none" stroke="${INK}" stroke-width="2"/><clipPath id="in"><circle cx="48" cy="48" r="42"/></clipPath><g clip-path="url(#in)">${body}</g>${pip}</svg>`;

/** The SVG badges for an action: one per tool it names, or its own glyph. */
export function actionBadges(kind) {
  const tools = ACTION[kind]?.tools;
  if (!tools) return GLYPH[kind] ? [disc(bandOf(kind), GLYPH[kind])] : [];
  const act = kind.startsWith('break') ? 'break' : 'fix';
  // The tool sits up and left of the pip, and a broken one tilts.
  const at = act === 'break' ? 'translate(-6 -6) rotate(-14 48 48)' : 'translate(-6 -6)';
  return tools.map((t) => disc(bandOf(kind), `<g transform="${at}">${TOOL[t]}</g>`, PIP[act]));
}

async function icons(kind) {
  const badges = actionBadges(kind);
  const size = badges.length > 1 ? 108 : 124;
  return Promise.all(badges.map(async (b, i) => ({ input: await sharp(Buffer.from(b), { density: 288 }).resize(size, size).png().toBuffer(), left: W - 6 - size - i * (size + 4), top: 6 })));
}

function overlay(p) {
  if (p.group === 'action') return `<rect width="${W}" height="30" fill="${bandOf(p.kind)}"/><rect y="30" width="${W}" height="3" fill="#1a120c" opacity=".5"/><rect y="${H - 16}" width="${W}" height="16" fill="${bandOf(p.kind)}"/>`;
  if (p.group === 'role') return `<rect y="${H - 14}" width="${W}" height="14" fill="${ROLE_TINT[p.kind]}"/><rect y="${H - 16}" width="${W}" height="2" fill="#1a120c" opacity=".5"/>`;
  if (p.group === 'reward') {
    const v = Number(p.kind.slice(6));
    return `<rect y="${H - 44}" width="${W}" height="44" fill="#2e2219" opacity=".85"/>` + Array.from({ length: v }, (_, i) => `<circle cx="${W / 2 - (v - 1) * 18 + i * 36}" cy="${H - 22}" r="12" fill="#e0ac3c" stroke="#5c3d0c" stroke-width="3"/>`).join('');
  }
  if (p.group === 'back') return `<rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="8" fill="none" stroke="#e0ac3c" stroke-width="3" opacity=".7"/>`;
  return '';
}

const rulesetsOf = (k) => {
  if (ROLE[k]) return ROLE[k].rulesets;
  if (['entrance', 'gold', 'coalL', 'coalR', 'cardBack'].includes(k)) return ['classic', 'expanded', 'duel'];
  if (k === 'roleBack' || k.startsWith('reward')) return k === 'roleBack' ? ['classic', 'expanded'] : ['classic'];
  const inClassic = CLASSIC_DECK.some(([c]) => c === k);
  return inClassic ? ['classic', 'expanded', 'duel'] : ['expanded'];
};

async function build(dir) {
  const out = 'public/art/mines';
  const MANIFEST = 'data/mines-art-manifest.json';
  const shipped = new Map(JSON.parse(readFileSync(MANIFEST, 'utf8')).map((m) => [m.card, m]));
  const manifest = [];
  const wrong = [];
  for (const p of PAINTED) {
    const seed = PICKS[p.kind] ?? SEEDS.tunnel[0];
    const src = p.group === 'tunnel' ? dir && join(dir, `${p.kind}-${seed}.webp`) : latest(p.kind);
    // A face with no source here keeps the file that ships, so tunnels survive a faces-only rebuild.
    if (!src || !existsSync(src)) {
      if (!shipped.has(p.kind)) throw new Error(`${p.kind}: no source and nothing shipped`);
      manifest.push(shipped.get(p.kind));
      continue;
    }
    const art = await sharp(src).resize(W, H, { fit: 'cover' }).toBuffer();
    const file = join(out, `${p.kind}.webp`);
    await sharp(art)
      .composite([{ input: border(overlay(p)) }, ...(await icons(p.kind)), { input: roundMask, blend: 'dest-in' }])
      .webp({ quality: 82, alphaQuality: 60, effort: 6 })
      .toFile(file);
    // Measure the framed file that ships, as MS-ART2 does: the border alone can tip a faint opening.
    if (p.group === 'tunnel') {
      const want = [...new Set(defOf(p.kind).links.flat())].sort();
      const { open } = await openings(file);
      if (open.join() !== want.join()) wrong.push(`${p.kind}: painted ${open.join('') || 'none'}, links say ${want.join('')}`);
    }
    manifest.push({
      asset: `mines/${p.kind}`, card: p.kind, category: p.group, rulesets: rulesetsOf(p.kind), file: `/art/mines/${p.kind}.webp`, width: W, height: H,
      variant: p.group === 'tunnel' ? `seed ${seed}` : src.replace(/.*[\\/]/, ''), source: p.group === 'tunnel' ? `AI Horde, Deliberate, img2img from the card's link layout at strength ${p.strength}` : 'Codex CLI built-in image tool, text prompt with accepted faces from this set as style references',
      fallback: 'none: MS-ART1 fails the build if the file is missing',
    });
  }
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 1)}\n`);
  console.log(`Wrote ${manifest.length} painted faces.`);
  if (wrong.length) {
    console.error(`MS-ART2: openings disagree with the links:\n${wrong.join('\n')}`);
    process.exit(1);
  }
}

const [cmd, dir, only] = process.argv.slice(2);
if (!import.meta.main) {
  // Imported for openings(); no command to run.
} else if (cmd === 'build') await build(dir);
else if (cmd === 'paint') {
  const flag = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
  codex(dir?.startsWith('--') ? null : dir?.split(','), flag('--ref', '').split(',').filter(Boolean), Number(flag('--n', 4)));
}
else if (cmd === 'layout') {
  // Writes every layout as PNG, for checking them by eye.
  mkdirSync(dir, { recursive: true });
  for (const k of PAINTED_TUNNELS) await sharp(Buffer.from(layout(defOf(k)))).png().toFile(join(dir, `${k}.png`));
} else if (cmd === 'generate' && dir) await generate(dir, only?.split(','));
else {
  console.error('usage: node scripts/art/mines-paint.mjs generate|build|layout <workdir> [kinds] | paint [kinds|groups] [--ref kinds] [--n 4]');
  process.exit(1);
}
