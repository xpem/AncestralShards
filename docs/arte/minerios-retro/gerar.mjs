/**
 * Arte retrô dos minérios, em uso nas cartas: pixel art de 16×16. Ver docs/GUIA-ARTE-MINERIOS.md.
 *   node docs/arte/minerios-retro/gerar.mjs      grava public/ores/<OreType>.png (16×16, transparente; o CSS amplia)
 * Cada caractere é um pixel: "." transparente, 0 (contorno) a 6 (brilho) na cor do minério, a-d na pedra do geodo.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const ORES = {
  // Moeda: sem carta, só ícone
  Quartz: {
    colors: ['#3a3450', '#625a80', '#9088b0', '#bcb4d6', '#d9d4e8', '#eeebf7', '#ffffff'],
    rock: { a: '#645a7a', b: '#857a9c', c: '#a89cc0' },
    art: `
.......00.......
......0650......
.....066430.....
.....065430.....
000..065430..000
0550.065430.0430
0654065430054320
.06540654304320.
..065406543320..
...0654543320...
..005544333200..
.0ccbbbbbbbbaa0.
.0cbbbbbbbaaaa0.
..0bbaabbaaaa0..
...0000000000...
................`,
  },
  Ruby: {
    colors: ['#5c0a24', '#96102f', '#c71f3c', '#ee3f55', '#ff6b74', '#ff9c98', '#ffe0d6'],
    art: `
................
................
...0000000000...
..056544344320..
.05665444433210.
0456543334432210
0433333333322110
.02443355322110.
..024435532110..
...0244533210...
....02453210....
.....024320.....
......0220......
.......00.......
................
................`,
  },
  Sapphire: {
    colors: ['#14185c', '#1f2f9e', '#2f50d4', '#4f7cff', '#6fa4ff', '#a3ccff', '#eaf6ff'],
    art: `
............000.
..........00650.
.........054530.
........0554320.
.......05543320.
......055643210.
.....0544633210.
....04446332110.
....0346533110..
...03365332410..
...0365332410...
...035332210....
..03433210......
..0232100.......
..02100.........
..000...........`,
  },
  Emerald: {
    colors: ['#06382f', '#0b5f45', '#148a57', '#2bb870', '#4fdc8c', '#93f5b0', '#e6ffe4'],
    art: `
........00......
......00550.....
.....0455520....
....045563210...
....055533210...
....044432110...
....054322110...
.00.054322110...
0450054322110...
0553054322110.00
0543054322110050
0443054321100540
.043204321104320
.04320432104320.
..0320032103210.
...00.0000.000..`,
  },
  Amethyst: {
    colors: ['#32105c', '#56209a', '#7c38cf', '#a15cf2', '#c084ff', '#dfb4ff', '#fbeaff'],
    rock: { a: '#1d1620', b: '#3b2f3c', c: '#66535f', d: '#8a6fa8' },
    art: `
.......00.......
...00.0460.00...
..0450054304500.
..0553055305320.
.00543054305310.
.ac054306430420a
acd0530465530dca
acd0460555430dca
abd0554054320dca
abcd043204310dba
.abcd0450450dcba
.abbcd03200dcba.
..abbcddddddcba.
...aabbccccbba..
.....aabbbbaa...
.......aaaa.....`,
  },
  // Um minério que o jogo ainda não tem leva `draft: true`: vai para a pasta `testes`, não para o jogo.
  Orpiment: {
    colors: ['#5a2008', '#a8430c', '#de6d10', '#f79a1a', '#ffc636', '#ffe57a', '#fffad6'],
    art: `
................
.....000000.....
.000.056650.000.
0565005543005540
0555405543054430
0455540543054320
.045554054304320
.034555405304320
..0345554043210.
..0334555443210.
...03344543210..
...02334432110..
....022332110...
.....0222110....
......00000.....
................`,
  },
  Jasper: {
    colors: ['#3d1210', '#6e2119', '#963022', '#b8452e', '#d2623f', '#ea8d63', '#ffd0ab'],
    rock: { a: '#9c6a2a', b: '#d9a24a', c: '#f6dda2' },
    art: `
................
................
................
......0000......
...000444430....
..04455644430...
.0455644bbb4300.
.044444bccbb4320
0444bbbbcb333320
04bbccbb33333210
0bccbb3333aa3210
0bbb33333abba210
.0332332aabba110
.022222abbaa1110
..0002211110000.
.....00000......`,
  },
  Aragonite: {
    colors: ['#47190f', '#873a1d', '#bd6532', '#de9350', '#f0bb80', '#fbdfb2', '#fffaec'],
    art: `
..........00....
.000.....0540...
05540...05430...
056430..054320..
0456430054320...
.04564305432000.
..04564314205430
.00004543143210.
0543211432132100
044322111111000.
.0000132143330..
...043221024430.
..04432000224430
.0443200..022340
.043200....0000.
..000...........`,
  },
  // Seixo alto e inclinado, com a rede de veios escuros da turquesa
  Turquoise: {
    colors: ['#0b3238', '#12646b', '#1b9296', '#2fbfbd', '#5fe0d6', '#a4f5ea', '#f0fffb'],
    rock: { a: '#3b2a22', b: '#6b4a35' },
    art: `
.......0000.....
.....0055400....
....0665544a0...
...0665544a430..
..065544444a330.
..05554444a3330.
.0aa54444ab3320.
.054aa44aa33320.
.05444aba433210.
.0444443ab33210.
.044443a333a210.
.043333a3333a10.
..0333a3332210..
..023332222110..
...0022221100...
.....00000......`,
  },
  // Fatia em gota: faixas concêntricas até o miolo de cristal
  Agate: {
    colors: ['#3a1420', '#7a2a35', '#b0483f', '#d97a55', '#f0ab7c', '#fbd9b5', '#fff6ea'],
    rock: { a: '#5b4038', b: '#8a6455' },
    art: `
................
000000..........
0bbbbb00000.....
0b22222bbbb00...
0b225552222bb0..
.0b2533555522b0.
.0b25333335522a0
..0b2533443352a0
..0b2534664352a0
..0b2534654352a0
..0b2533443352a0
...0b253333522a0
...0b225555522a0
....0ab22222aa0.
.....00aaaaa00..
.......00000....`,
  },
  // Gema lapidada em losango, com a mesa no centro
  Citrine: {
    colors: ['#5c2c04', '#9c5608', '#cf8210', '#f2ad1f', '#ffcf4d', '#ffe996', '#fffce0'],
    art: `
.......00.......
......0530......
......0530......
.....055330.....
....05564330....
...0555643330...
..055566443330..
.05555554443330.
.04445553331110.
..044455331110..
...0444531110...
....02253110....
.....022110.....
......0210......
......0210......
.......00.......`,
  },
};

function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) raw.set(pixel(x, y), y * (size * 4 + 1) + 1 + x * 4);
  const chunk = (type, data) => {
    const out = Buffer.alloc(data.length + 12);
    out.writeUInt32BE(data.length, 0); out.write(type, 4); out.set(data, 8);
    out.writeUInt32BE(crc32(out.subarray(4, data.length + 8)), data.length + 8);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const OUT = new URL('../../../public/ores/', import.meta.url);
const DRAFTS = new URL('testes/', import.meta.url);
for (const dir of [OUT, DRAFTS]) mkdirSync(dir, { recursive: true });
for (const [name, { colors, rock, art, draft }] of Object.entries(ORES)) {
  const rows = art.trim().split('\n');
  const bad = rows.findIndex((r) => r.length !== rows.length);
  if (bad >= 0) throw new Error(`${name}: a linha ${bad + 1} tem ${rows[bad].length} pixels, e o desenho tem ${rows.length} linhas.`);
  const rgba = (c) => { const h = c === '.' ? null : (colors[c] ?? rock[c]); return h ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(255) : [0, 0, 0, 0]; };
  writeFileSync(new URL(`${name}.png`, draft ? DRAFTS : OUT), png(rows.length, (x, y) => rgba(rows[y][x])));
  console.log(`${name}: ok`);
}

// Folha de revisão: todos lado a lado na carta, em 48px e em silhueta. Abra no navegador.
const images = Object.entries(ORES).map(([name, { draft }]) => ({ name, draft, src: `${draft ? 'testes' : '../../../public/ores'}/${name}.png` }));
const small = images.map((i) => `<img src="${i.src}" width="48" height="48">`).join('');
writeFileSync(new URL('comparar.html', import.meta.url), `<!doctype html><meta charset="utf-8"><title>Minérios retrô</title>
<style>
  body { margin: 0; background: #0d0907; color: #f1e6d3; font: 700 18px Georgia, serif; }
  img { image-rendering: pixelated; }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 16px; padding: 16px; }
  .card { padding: 20px 0 14px; text-align: center; border: 5px solid #6d675f; border-radius: 16px; background: linear-gradient(#231a12, #0b0806); }
  .card img { display: block; margin: 0 auto 14px; } .draft { border-color: #f5b942; }
  .row { display: flex; flex-wrap: wrap; gap: 28px; padding: 14px 24px; } .shape { background: #a8977d; } .shape img { filter: brightness(0); }
</style>
<div class="cards">${images.map((i) => `<div class="card ${i.draft ? 'draft' : ''}"><img src="${i.src}" width="192" height="192">${i.name}${i.draft ? ' (teste)' : ''}</div>`).join('')}</div>
<div class="row">${small}</div><div class="row shape">${small}</div>
`);
