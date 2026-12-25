/**
 * Gera a arte dos minérios: PNG transparente aqui e, com --jogo, o WebP de `public/ores/`. Ver docs/GUIA-ARTE-MINERIOS.md.
 *
 *   node docs/arte/minerios/gerar.mjs [Ruby Sapphire ...] [--jogo] [--tamanho 1024] [--saida PASTA]
 *
 * Cada cristal é um sólido convexo (lista de planos). Um raio por amostra reflete na faceta, refrata para dentro,
 * quica nas paredes internas e sai para um estúdio igual para todos: luz dourada do alto à esquerda e contorno frio
 * à direita. Determinístico: rodar de novo dá a mesma imagem.
 * Sem dependências; o --jogo usa o Chrome instalado para o WebP (outro caminho: variável CHROME).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { deflateSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------- contas

const { sin, cos, exp, sqrt, abs, max, min, PI, hypot } = Math;
const rad = (d) => (d * PI) / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (p, v, t) => [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Matriz (linhas) × vetor, e a volta pela transposta. */
const mul = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
const mulT = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);
const matmul = (a, b) => a.map((r) => [0, 1, 2].map((i) => r[0] * b[0][i] + r[1] * b[1][i] + r[2] * b[2][i]));

/** Graus: gira no eixo do cristal (y), inclina para a câmera (x) e tomba (z), nessa ordem. */
function rot(x = 0, y = 0, z = 0) {
  const [a, b, c] = [rad(x), rad(y), rad(z)];
  const rx = [[1, 0, 0], [0, cos(a), -sin(a)], [0, sin(a), cos(a)]];
  const ry = [[cos(b), 0, sin(b)], [0, 1, 0], [-sin(b), 0, cos(b)]];
  const rz = [[cos(c), -sin(c), 0], [sin(c), cos(c), 0], [0, 0, 1]];
  return matmul(rz, matmul(rx, ry));
}

function random(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, range: (a, b) => a + (b - a) * next(), normal: (d = 1) => d * sqrt(-2 * Math.log(1 - next())) * cos(2 * PI * next()) };
}

/** Ruído suave: soma de senos em direções fixas (mais ou menos de -1 a 1). */
function makeNoise(seed) {
  const r = random(seed);
  const waves = [];
  for (const [f, a] of [[1, 0.5], [2.1, 0.27], [4.3, 0.15], [8.7, 0.08]]) {
    for (let i = 0; i < 3; i++) {
      const d = unit([r.normal(), r.normal(), r.normal()]);
      waves.push([d[0] * f * 2.6, d[1] * f * 2.6, d[2] * f * 2.6, r.range(0, 6.283), a / 1.7]);
    }
  }
  return (x, y, z) => { let s = 0; for (const w of waves) s += w[4] * sin(x * w[0] + y * w[1] + z * w[2] + w[3]); return s; };
}

/** Cor hexadecimal em luz linear. */
const rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

// ---------------------------------------------------------------- luz

const KEY = unit([-0.62, 0.68, 0.52]);
const RIM = unit([0.93, 0.08, -0.18]);
const FILL = unit([0.25, -0.55, 0.8]);
const DARK = unit([0.35, 0.75, -0.55]);
const GOLD = [1, 0.8, 0.5];
const COOL = [0.5, 0.72, 1];
const lobe = (v, axis, size, soft) => 1 / (1 + exp(-(dot(v, axis) - cos(rad(size))) / soft));

/** O estúdio visto por reflexos e refrações. A faixa escura dá contraste entre as facetas. */
function studio(v) {
  const up = (v[1] * 0.5 + 0.5) ** 1.5 * 0.34;
  const key = 5 * lobe(v, KEY, 24, 0.025) + 1.1 * lobe(v, KEY, 52, 0.1);
  const rim = 2.2 * lobe(v, RIM, 26, 0.04);
  const fill = 0.05 + 0.6 * lobe(v, FILL, 22, 0.06);
  const k = 1 - 0.55 * lobe(v, DARK, 26, 0.05);
  return [0, 1, 2].map((i) => (fill + up + key * GOLD[i] + rim * COOL[i]) * k);
}

const reflect = (v, n) => along(v, n, -2 * dot(v, n));
/** `null` = reflexão total. */
function refract(v, n, eta) {
  const c = -dot(v, n);
  const k = 1 - eta * eta * (1 - c * c);
  if (k <= 0) return null;
  const s = eta * c - sqrt(k);
  return unit([eta * v[0] + s * n[0], eta * v[1] + s * n[1], eta * v[2] + s * n[2]]);
}
const fresnel = (c) => 0.05 + 0.95 * (1 - clamp(c)) ** 5;

// ---------------------------------------------------------------- sólidos

/** `n` planos em volta do eixo y. `slope` em graus: 0 = parede vertical, 90 = tampa. */
function ring(slope, d, { n = 6, phase = 0, jitter = 0, seed = 1 } = {}) {
  const r = random(seed);
  return Array.from({ length: n }, (_, i) => {
    const a = rad(phase) + (i * 2 * PI) / n + r.normal(jitter * 0.25);
    const s = rad(slope);
    return [[cos(a) * cos(s), sin(s), sin(a) * cos(s)], d * (1 + r.normal(jitter))];
  });
}
const plane = (n, d) => [[unit(n), d]];

class Crystal {
  constructor(planes, turn, look, { at = [0, 0, 0], scale = 1 } = {}) {
    Object.assign(this, { turn, look, at, scale });
    this.n = planes.map(([n]) => mul(turn, n));
    this.d = planes.map(([, d], i) => d * scale + dot(this.n[i], at));
  }

  local(p) {
    const q = mulT(this.turn, [p[0] - this.at[0], p[1] - this.at[1], p[2] - this.at[2]]);
    return [q[0] / this.scale, q[1] / this.scale, q[2] / this.scale];
  }

  enter(o, v) {
    let near = -Infinity, far = Infinity, k = -1;
    for (let i = 0; i < this.n.length; i++) {
      const q = dot(v, this.n[i]);
      const h = this.d[i] - dot(o, this.n[i]);
      if (abs(q) < 1e-9) { if (h < 0) return null; continue; }
      const t = h / q;
      if (q < 0) { if (t > near) { near = t; k = i; } } else if (t < far) far = t;
    }
    return near < far ? { t: near, k } : null;
  }

  leave(o, v) {
    let t = Infinity, k = 0;
    for (let i = 0; i < this.n.length; i++) {
      const q = dot(v, this.n[i]);
      if (q <= 1e-7) continue;
      const x = (this.d[i] - dot(o, this.n[i])) / q;
      if (x < t) { t = x; k = i; }
    }
    return { t: max(t, 0), k };
  }

  /** Distância até a aresta mais próxima da faceta. */
  edge(p, k) {
    let best = Infinity;
    for (let i = 0; i < this.n.length; i++) {
      if (i === k) continue;
      const c = dot(this.n[k], this.n[i]);
      best = min(best, (this.d[i] - dot(p, this.n[i])) / sqrt(max(1 - c * c, 1e-4)));
    }
    return best;
  }

  color(o, v, { t, k }) {
    const L = this.look;
    const p = along(o, v, t);
    const n = this.n[k];
    const f0 = fresnel(-dot(v, n));
    const mirror = studio(reflect(v, n));
    const ior = L.ior ?? 1.5;
    const sigma = L.tint.map((x) => (-Math.log(x) * (L.density ?? 1)) / this.scale);

    // Miolo: segue o raio por dentro, com absorção, brilho interno e quiques nas paredes.
    let d = refract(v, n, 1 / ior);
    let q = p;
    const w = [1 - f0, 1 - f0, 1 - f0];
    const inner = [0, 0, 0];
    for (let bounce = 0; bounce < 6; bounce++) {
      const out = this.leave(along(q, d, 1e-5), d);
      if (L.volume && bounce < 2) {
        const steps = 12;
        for (let i = 0; i < steps; i++) {
          const s = (out.t * (i + 0.5)) / steps;
          const e = L.volume(...this.local(along(q, d, s)));
          for (let c = 0; c < 3; c++) inner[c] += (w[c] * exp(-sigma[c] * s) * e[c] * out.t) / steps / this.scale;
        }
      }
      for (let c = 0; c < 3; c++) w[c] *= exp(-sigma[c] * out.t);
      q = along(q, d, out.t);
      const back = this.n[out.k].map((x) => -x);
      const gone = refract(d, back, ior);
      const f = gone ? fresnel(-dot(d, back)) : 1;
      if (gone) { const s = studio(gone); for (let c = 0; c < 3; c++) inner[c] += w[c] * (1 - f) * s[c]; }
      for (let c = 0; c < 3; c++) w[c] *= f;
      d = unit(reflect(d, back));
    }

    // Pintura: cada faceta tem um tom próprio pela luz e as arestas recebem um fio claro.
    const lam = clamp(dot(n, KEY)), rim = clamp(dot(n, RIM));
    const paint = L.paint ?? 0.35;
    const e = this.edge(p, k) / (L.edge ?? 0.008);
    const line = exp(-e * e) + 0.16 * exp(-((e / 5) ** 2));
    // Degradê do alto à esquerda para baixo à direita, como numa pintura.
    const fall = clamp(1 + 0.55 * (dot(p, KEY) - dot(this.at, KEY)) / this.scale, 0.35, 1.7);
    return [0, 1, 2].map((c) => {
      const glass = mirror[c] * f0 + inner[c] + w[c] * 0.1;
      const body = L.color[c] * (0.05 + 1.9 * lam ** 1.4 * GOLD[c] + 0.45 * rim * COOL[c]) * fall * 1.7;
      return (glass * (1 - paint) + body * paint) * (0.55 + 0.45 * fall) + line * (0.04 + 1.1 * lam * GOLD[c] + 0.35 * rim * COOL[c] + 0.12 * L.color[c]);
    });
  }
}

/** Casca de pedra irregular com uma cavidade virada para a câmera. */
class Geode {
  constructor() {
    [this.a, this.b, this.c, this.g, this.h] = [40, 41, 42, 44, 46].map(makeNoise);
  }
  cave(p) { return hypot(p[0] / 0.9, p[1] / 0.77, p[2] / 0.72 - 0.25); }
  shell(p) { return hypot(p[0] / 1.12, p[1] / 0.98, p[2] / 0.78); }

  sdf(p) {
    const [x, y, z] = p;
    const outer = (this.shell(p) - 1 - 0.055 * this.a(x * 1.1, y * 1.1, z * 1.1) - 0.03 * this.b(x * 3, y * 3, z * 3)) * 0.78;
    const front = z - 0.2 - 0.07 * this.c(x * 1.4, y * 1.4, 0);
    const inner = (this.cave(p) - 1.05 - 0.05 * this.b(x * 2, y * 2, z * 2)) * 0.7;
    // Casca quebrada no alto, em diagonal: os cristais aparecem por cima e a silhueta fica única.
    const broken = (y * 0.95 + x * 0.3 - 0.2 - 0.16 * this.b(x * 1.7, 0, z)) * 0.8;
    return max(outer, front, -inner, broken);
  }

  enter(o, v) {
    if (hypot(o[0], o[1]) > 1.4) return null;
    let t = 3.6;
    for (let i = 0; i < 140 && t < 6.4; i++) {
      const s = this.sdf(along(o, v, t));
      if (abs(s) < 0.0015) return { t };
      t += clamp(s, -0.05, 0.2) * 0.7;
    }
    return null;
  }

  color(o, v, { t }) {
    const p = along(o, v, t);
    const [x, y, z] = p;
    const h = 0.004;
    const n = unit([[h, 0, 0], [0, h, 0], [0, 0, h]].map((e) => this.sdf(along(p, e, 1)) - this.sdf(along(p, e, -1))));
    const cut = smooth(0.55, 0.85, n[2]) * smooth(0.02, 0.1, z);
    const inside = (1 - smooth(1.06, 1.12, this.cave(p))) * (1 - cut);
    const grain = this.g(x * 6, y * 6, z * 6);
    // Casca escura, borda do corte em camadas de ágata e tapete roxo dentro da cavidade.
    const band = 0.5 + 0.5 * sin(this.shell(p) * 62 + 2.5 * this.h(x * 2, y * 2, z * 2));
    const rock = [0.06, 0.048, 0.06].map((c) => c * (1 + 0.5 * grain));
    const agate = [0.13, 0.085, 0.3].map((c) => c * (0.2 + 0.9 * band));
    const deep = 0.12 + 0.6 * smooth(-0.45, 0.15, z);
    const cave = [0.09, 0.03, 0.26].map((c) => c * deep * (1 + 0.5 * grain));
    const base = mix(mix(rock, agate, cut), cave, inside);
    const lam = clamp(dot(n, KEY)), rim = clamp(dot(n, RIM));
    const spec = clamp(dot(n, unit([KEY[0] - v[0], KEY[1] - v[1], KEY[2] - v[2]]))) ** 30;
    return [0, 1, 2].map((c) => base[c] * (0.38 + 2.7 * lam * GOLD[c] + 1.5 * rim * COOL[c]) + 0.25 * spec * GOLD[c]);
  }
}

// ---------------------------------------------------------------- minérios (forma e cor: seção 3 do guia)

const ORES = {
  /** Baixo e largo, topo plano, brasa no centro. */
  Ruby() {
    const fire = makeNoise(3);
    const look = {
      color: rgb('#ff4f6d'), tint: [0.92, 0.09, 0.3], density: 0.8, ior: 1.55, paint: 0.34,
      volume: (x, y, z) => {
        const e = exp(-((hypot(x, y * 1.35, z) / 0.34) ** 2)) * clamp(1 + 0.9 * fire(x * 2, y * 1.1, z * 2), 0, 2) * 5;
        return [e, e * 0.26, e * 0.2];
      },
    };
    const planes = [
      ...ring(0, 1, { jitter: 0.035, seed: 1 }), ...ring(48, 1.02, { jitter: 0.02, seed: 2 }), ...ring(-48, 1.0, { jitter: 0.02, seed: 4 }),
      ...plane([0.02, 1, 0.03], 0.62), ...plane([0, -1, 0], 0.66),
    ];
    return [new Crystal(planes, rot(33, 12, -10), look)];
  },

  /** Alongado, com duas pontas; reflexos de água por dentro. */
  Sapphire() {
    const wave = makeNoise(11);
    const look = {
      color: rgb('#4f7cff'), tint: [0.1, 0.3, 0.95], density: 0.7, ior: 1.7, paint: 0.4,
      volume: (x, y, z) => {
        const c = exp(-((wave(x * 2.4, y * 1.2, z * 2.4) / 0.06) ** 2)) * 2.6;
        return [c * 0.16, c * 0.6, 0.05 + c];
      },
    };
    const planes = [
      ...ring(9, 0.62, { jitter: 0.03, seed: 3 }), ...ring(-9, 0.62, { jitter: 0.03, seed: 5 }),
      ...ring(27, 0.84, { phase: 30, jitter: 0.02, seed: 7 }), ...ring(-27, 0.84, { phase: 30, jitter: 0.02, seed: 8 }),
    ];
    return [new Crystal(planes, rot(12, 20, -24), look)];
  },

  /** Coluna alta de ponta quebrada em diagonal, com duas menores na base; redemoinhos por dentro. */
  Emerald() {
    const wind = makeNoise(21);
    const look = {
      color: rgb('#3fd08a'), tint: [0.1, 0.86, 0.42], density: 0.75, ior: 1.5, paint: 0.34,
      volume: (x, y, z) => {
        const s = exp(-((sin(Math.atan2(z, x) + y * 3.2 + 1.6 * wind(x * 1.3, y * 1.3, z * 1.3)) / 0.22) ** 2)) * 1.1;
        return [s * 0.2, 0.05 + s, 0.02 + s * 0.5];
      },
    };
    const big = [
      ...ring(0, 0.5, { jitter: 0.04, seed: 2 }), ...plane([0.62, 1, 0.3], 1.12), ...plane([-0.55, 1, 0.45], 1.22),
      ...ring(-50, 0.98, { jitter: 0.02, seed: 9 }), ...plane([0, -1, 0], 1.18),
    ];
    const small = [...ring(0, 0.25, { jitter: 0.05, seed: 12 }), ...plane([-0.7, 1, 0.35], 0.48), ...plane([0.6, 1, 0.5], 0.56), ...plane([0, -1, 0], 0.62)];
    return [
      new Crystal(big, rot(17, 12, -7), look),
      new Crystal(small, rot(17, 40, 16), look, { at: [-0.46, -0.66, 0.3], scale: 1.12 }),
      new Crystal(small, rot(17, 5, -27), look, { at: [0.43, -0.82, 0.32], scale: 0.9 }),
    ];
  },

  /** Geodo quebrado: meia casca de pedra escura e cristais saindo da cavidade, por cima da borda. */
  Amethyst() {
    const look = {
      color: rgb('#b06cff'), tint: [0.55, 0.17, 0.93], density: 0.55, ior: 1.5, paint: 0.36,
      volume: (x, y) => { const e = exp(-(((y - 0.2) / 0.5) ** 2)); return [e * 0.34, e * 0.08, e * 0.62]; },
    };
    const r = random(5);
    const spots = [[0.02, 0.05]];
    for (const [count, radius, turn] of [[6, 0.31, 0.5], [11, 0.57, 0.1], [17, 0.79, 0.2]]) {
      for (let i = 0; i < count; i++) {
        const a = ((i + r.range(-0.22, 0.22)) * 2 * PI) / count + turn;
        const d = radius * r.range(0.9, 1.08);
        spots.push([d * cos(a), d * sin(a)]);
      }
    }
    const crystals = spots.map(([x, y], i) => {
      const far = hypot(x, y);
      const up = clamp((y + 0.05) / 0.6);
      const scale = (0.33 - (0.17 - 0.12 * up) * far) * r.range(0.8, 1.2);
      const axis = unit([x * (0.4 + 0.5 * up) + r.normal(0.16), y * 0.25 + 0.3 + 1.5 * up + r.normal(0.16), 1 - 0.55 * up]);
      const side = unit(cross(axis, [0, 1, 0.01]));
      const last = cross(side, axis);
      const base = [0, 1, 2].map((c) => [side[c], axis[c], last[c]]);
      const planes = [
        ...ring(0, 0.55, { jitter: 0.06, seed: 30 + i }), ...ring(38, 0.98 + r.range(-0.1, 0.25), { jitter: 0.05, seed: 60 + i }), ...plane([0, -1, 0], 2.4),
      ];
      return new Crystal(planes, matmul(base, rot(0, r.range(0, 60), 0)), look, { at: [x * 0.98, y * 0.84, 0.0 - 0.12 * far * far], scale });
    });
    return [...crystals, new Geode()];
  },
};

// ---------------------------------------------------------------- imagem

const VIEW = [0, 0, -1];

function firstHit(objs, o) {
  let best = null;
  for (const obj of objs) {
    const h = obj.enter(o, VIEW);
    if (h && (!best || h.t < best.t)) best = { ...h, obj };
  }
  return best;
}

/** Curva suave: segura os brilhos sem lavar a cor. */
function tone(c) {
  const lum = max(c[0], c[1], c[2], 1e-6);
  const k = (1 - exp(-1.5 * lum ** 1.25)) / lum;
  const white = clamp((lum - 1.6) / 5, 0, 0.75);
  return c.map((x) => max(x, 0) * k * (1 - white) + white);
}

/** Enquadramento: o lado maior ocupa 92% do quadro (a carta já dá o respiro em volta). */
function frame(objs) {
  let [x0, y0, x1, y1] = [9, 9, -9, -9];
  for (let y = -2; y <= 2; y += 0.02) for (let x = -2; x <= 2; x += 0.02) {
    if (!firstHit(objs, [x, y, 5])) continue;
    x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y);
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, half: max(x1 - x0, y1 - y0) / 2 / 0.92 };
}

const SS = 3;

/** Uma linha de cada `step`, para repartir a imagem entre os núcleos. */
function renderRows({ name, size, start, step, view }) {
  const objs = ORES[name]();
  const rows = [];
  for (let py = start; py < size; py += step) {
    const row = new Uint8Array(size * 4);
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let s = 0; s < SS * SS; s++) {
        const u = ((px + ((s % SS) + 0.5) / SS) / size) * 2 - 1;
        const w = ((py + (Math.floor(s / SS) + 0.5) / SS) / size) * 2 - 1;
        const o = [view.x + u * view.half, view.y - w * view.half, 5];
        const hit = firstHit(objs, o);
        if (!hit) continue;
        const c = tone(hit.obj.color(o, VIEW, hit));
        r += c[0]; g += c[1]; b += c[2]; a++;
      }
      if (a) [r, g, b].forEach((x, i) => (row[px * 4 + i] = Math.round(clamp((x / a) ** (1 / 2.2)) * 255)));
      row[px * 4 + 3] = Math.round((a / (SS * SS)) * 255);
    }
    rows.push([py, row]);
  }
  return rows;
}

function crc(buf) {
  let c = ~0;
  for (const x of buf) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); }
  return ~c >>> 0;
}
function png(size, rows) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (const [y, row] of rows) raw.set(row, y * (size * 4 + 1) + 1);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Reduz o PNG para 512px e converte para WebP num canvas do Chrome sem janela. */
function webp(image) {
  const dir = mkdtempSync(join(tmpdir(), 'minerios-'));
  try {
    const page = join(dir, 'p.html');
    writeFileSync(page, `<img src="data:image/png;base64,${image.toString('base64')}"><script>onload=()=>{const c=document.createElement('canvas');c.width=c.height=512;
      const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(document.images[0],0,0,512,512);document.body.textContent=c.toDataURL('image/webp',.9)}</script>`);
    const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    const dom = execFileSync(chrome, ['--headless', '--disable-gpu', `--user-data-dir=${join(dir, 'chrome')}`, '--dump-dom', `file:///${page.replaceAll('\\', '/')}`],
      { encoding: 'utf8', maxBuffer: 1e8, timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] });
    const data = dom.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/);
    if (!data) throw new Error('O Chrome não devolveu o WebP.');
    return Buffer.from(data[1], 'base64');
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args.splice(i, 2)[1]; };
  const size = Number(option('--tamanho', 1024));
  const dir = option('--saida', HERE);
  const game = args.includes('--jogo') && args.splice(args.indexOf('--jogo'), 1).length > 0;
  const names = args.length ? args : Object.keys(ORES);
  mkdirSync(dir, { recursive: true });
  // Deixa dois núcleos livres para o resto do computador.
  const step = max(1, availableParallelism() - 2);
  for (const name of names) {
    if (!ORES[name]) throw new Error(`Minério desconhecido: ${name}`);
    const view = frame(ORES[name]());
    const parts = await Promise.all(Array.from({ length: step }, (_, start) => new Promise((ok, fail) => {
      new Worker(fileURLToPath(import.meta.url), { workerData: { name, size, start, step, view } }).on('message', ok).on('error', fail);
    })));
    const image = png(size, parts.flat());
    writeFileSync(join(dir, `${name}.png`), image);
    if (game) {
      const out = join(HERE, '../../../public/ores');
      mkdirSync(out, { recursive: true });
      writeFileSync(join(out, `${name}.webp`), webp(image));
    }
    console.log(`${name}: ok`);
  }
}

if (isMainThread) await main();
else parentPort.postMessage(renderRows(workerData));
