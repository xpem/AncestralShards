/**
 * Símbolos dos chacras, os elementos dos minérios: pixel art de 16×16 em SVG, numa cor só (`currentColor`).
 *   node docs/arte/chacras/gerar.mjs      grava <nome>.svg e previa.html nesta pasta
 *   e, para os que já têm minério (`element`), public/chakras/<Element>.svg, usado no jogo
 * Só a metade esquerda é desenhada (8 colunas); a direita é o espelho. "#" é um pixel cheio.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

/** Desenha por fórmula: `inside(x, y)` com a origem no centro da grade. */
const shape = (inside) =>
  Array.from({ length: 16 }, (_, y) => Array.from({ length: 8 }, (_, x) => (inside(x - 7.5, y - 7.5) ? '#' : '.')).join('')).join('\n');

const CHAKRAS = [
  { id: 'raiz', name: 'Raiz', element: 'Root', chakra: 'Básico', stone: 'Rubi, Jaspe', color: '#ff4f5e', boot: 'tree-fill', art: `
.......#
......##
.....###
........
....####
..#.####
.##.##..
###.##..
###.##..
.##.##..
..#.####
....####
........
.....###
......##
.......#` },
  { id: 'fluxo', name: 'Fluxo', element: 'Flow', chakra: 'Sacral', stone: 'Aragonita', color: '#ff8f3f', boot: 'moon-fill', art: `
........
.......#
......##
......##
.#.....#
##......
##......
###.....
###.....
####....
#####..#
.#######
.#######
..######
....####
........` },
  { id: 'sol', name: 'Sol', element: 'Sun', chakra: 'Plexo solar', stone: 'Ouropigmento', color: '#ffd84a', boot: 'sun-fill', art: `
.......#
.#.....#
..#....#
........
..######
..######
...##...
##.###..
....##..
....###.
.....##.
..#..###
.#....##
......##
.......#
........` },
  { id: 'coracao', name: 'Coração', element: 'Heart', chakra: 'Cardíaco', stone: 'Esmeralda', color: '#3fd08a', boot: 'heart-fill',
    art: shape((x, y) => {
      const r = Math.hypot(x, y);
      if (r < 2.2) return true;
      if (r < 3.4) return false;
      return [0, 1, 2, 3, 4, 5].some((i) => {
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        return Math.hypot(x - 5.2 * Math.cos(a), y - 5.2 * Math.sin(a)) < 2.5;
      });
    }) },
  { id: 'voz', name: 'Voz', chakra: 'Laríngeo', stone: '', color: '#5fd0ff', boot: 'chat-fill',
    art: shape((x, y) => {
      const r = Math.hypot(x, y);
      return r < 3 || (r > 5.7 && r < 8 && Math.abs(x) > 2);
    }) },
  { id: 'visao', name: 'Visão', element: 'Vision', chakra: 'Frontal', stone: 'Safira', color: '#6f7bff', boot: 'eye-fill', art: `
........
.......#
......##
.......#
........
.....###
...#####
.####...
###...##
###...##
.####...
...#####
.....###
........
........
........` },
  { id: 'coroa', name: 'Coroa', element: 'Crown', chakra: 'Coronário', stone: 'Ametista', color: '#cf7dff', boot: 'gem', art: `
........
.......#
......##
......##
..#..###
..##.###
..##.###
#.###.##
##.##.##
##.###.#
.##.##.#
.###.##.
..######
....####
........
........` },
];

const dir = new URL('./', import.meta.url);
const svgOf = (art) => {
  const rows = art.trim().split('\n').map((l) => l + [...l].reverse().join(''));
  if (rows.length !== 16 || rows.some((r) => r.length !== 16)) throw new Error('A grade precisa ser 16×16.');
  const d = rows.flatMap((r, y) => [...r.matchAll(/#+/g)].map((m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
};
const boot = (n) => readFileSync(new URL(`../../../node_modules/bootstrap-icons/icons/${n}.svg`, dir), 'utf8');
const at = (svg, px) => `<span class="i" style="--s:${px}px">${svg}</span>`;

const game = new URL('../../../public/chakras/', dir);
mkdirSync(game, { recursive: true });
for (const c of CHAKRAS) {
  c.svg = svgOf(c.art);
  writeFileSync(new URL(`${c.id}.svg`, dir), c.svg + '\n');
  if (c.element) writeFileSync(new URL(`${c.element}.svg`, game), c.svg + '\n');
}

const list = (f) => CHAKRAS.map(f).join('');
const tags = (icon, px, cls = '') => `<div class="tags ${cls}">${list((c) => `<span class="tag"><b style="color:${c.color}">${at(icon(c), px)}</b> ${c.name}</span>`)}</div>`;
const own = (c) => c.svg;
const bs = (c) => boot(c.boot);
writeFileSync(new URL('previa.html', dir), `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Prévia dos símbolos dos chacras</title><style>
body{margin:0 auto;max-width:900px;padding:20px;background:#0d0907;color:#f1e6d3;font:15px Inter,system-ui,sans-serif}
h1{font-size:21px;margin:0 0 16px}h2{font-size:14px;margin:22px 0 8px;color:#ffd978}
.i{display:inline-block;width:var(--s);height:var(--s);vertical-align:-.15em}.i svg{width:100%;height:100%;display:block}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}
.card{background:#1a130d;border:1px solid #3a2a1b;border-radius:12px;padding:14px 6px;text-align:center}
.card strong,.card small{display:block}.card strong{margin-top:10px}small{color:#a8977d}
.tags{display:flex;flex-wrap:wrap;gap:6px}.tag{font-size:11.5px;padding:3px 8px;border-radius:99px;background:#2b1f10}
.gray{filter:grayscale(1)}</style>
<h1>Símbolos dos chacras</h1>
<div class="grid" data-ui="own">${list((c) => `<div class="card"><b style="color:${c.color}">${at(c.svg, 64)}</b><strong>${c.name}</strong><small>${c.chakra}</small><small>${c.stone || 'sem pedra ainda'}</small></div>`)}</div>
<h2>No jogo, a 16 px</h2>${tags(own, 16)}
<h2>No tamanho dos ícones atuais, 11,5 px</h2>${tags(own, 11.5)}
<h2>Sem cor (só a forma), a 16 px</h2>${tags(own, 16, 'gray')}
<h2>Bootstrap Icons, a 16 px</h2>${tags(bs, 16)}
<h2>Bootstrap Icons, ampliado</h2><div class="grid">${list((c) => `<div class="card"><b style="color:${c.color}">${at(bs(c), 48)}</b><small style="margin-top:8px">${c.name}</small></div>`)}</div>
</html>`);
