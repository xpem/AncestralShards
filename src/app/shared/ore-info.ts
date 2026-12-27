import { CraftedStage, Element, ItemStage, MissionReward, OreType } from '../models/shards.model';

/** Só apresentação (nome e cor). Nada de balanceamento aqui. */
export interface OreLook { label: string; color: string; }

export const ORE_INFO: Record<OreType, OreLook> = {
  Quartz: { label: 'Quartzo', color: '#d9d4e8' },
  Sapphire: { label: 'Safira', color: '#4f7cff' },
  Ruby: { label: 'Rubi', color: '#ff4f6d' },
  Emerald: { label: 'Esmeralda', color: '#3fd08a' },
  Amethyst: { label: 'Ametista', color: '#b06cff' },
  Orpiment: { label: 'Ouropigmento', color: '#ffc636' },
  Jasper: { label: 'Jaspe', color: '#b8452e' },
  Aragonite: { label: 'Aragonita', color: '#f0bb80' },
  Turquoise: { label: 'Turquesa', color: '#2fbfbd' },
  Agate: { label: 'Ágata', color: '#d97a55' },
  Citrine: { label: 'Citrino', color: '#f2ad1f' },
};

const FALLBACK_ORE: OreLook = { label: '', color: '#a8977d' };

/** Aparência de um minério; um valor que o front ainda não conhece não pode quebrar a tela. */
export const oreLook = (o: string): OreLook => (ORE_INFO as Record<string, OreLook | undefined>)[o] ?? { ...FALLBACK_ORE, label: o };
export const oreLabel = (o: OreType): string => oreLook(o).label;
export const oreColor = (o: OreType): string => oreLook(o).color;
/** Imagem da carta, em pixel art de 16×16 (docs/GUIA-ARTE-MINERIOS.md): amplie com `image-rendering: pixelated`, em múltiplos de 16. O arquivo pode ainda não existir: quem usa trata o erro. */
export const oreImage = (o: OreType): string => `ores/${o}.png`;

/** Recompensa como texto: "10 XP + 50 Quartzo". */
export const rewardText = (r: MissionReward): string =>
  [...(r.xp > 0 ? [`${r.xp} XP`] : []), ...r.ores.map((o) => `${o.quantity} ${oreLabel(o.oreType)}`)].join(' + ');

/**
 * Elementos (chacras): só nome, símbolo e cor (as regras vêm de `state.ores` e `state.combat`).
 * O símbolo vem de `docs/arte/chacras/gerar.mjs`; desenhe-o com `<app-element-icon>`.
 */
export interface ElementLook { label: string; image: string | null; color: string; }
const ELEMENT_INFO: Record<Element, ElementLook> = {
  Neutral: { label: 'Neutro', image: null, color: '#d9d4e8' },
  Root: { label: 'Raiz', image: 'chakras/Root.svg', color: '#ff4f5e' },
  Flow: { label: 'Fluxo', image: 'chakras/Flow.svg', color: '#ff8f3f' },
  Sun: { label: 'Sol', image: 'chakras/Sun.svg', color: '#ffd84a' },
  Heart: { label: 'Coração', image: 'chakras/Heart.svg', color: '#3fd08a' },
  Voice: { label: 'Voz', image: 'chakras/Voice.svg', color: '#5fd0ff' },
  Vision: { label: 'Visão', image: 'chakras/Vision.svg', color: '#6f7bff' },
  Crown: { label: 'Coroa', image: 'chakras/Crown.svg', color: '#cf7dff' },
};
export const elementLook = (e: string): ElementLook =>
  (ELEMENT_INFO as Record<string, ElementLook | undefined>)[e] ?? { label: e, image: null, color: '#a8977d' };

const STAGE_LABEL: Record<ItemStage, string> = { Raw: 'Bruto', Polished: 'Polido', Faceted: 'Facetado' };
export const stageLabel = (s: ItemStage): string => STAGE_LABEL[s] ?? s;
export const CRAFTED_STAGES: CraftedStage[] = ['Polished', 'Faceted'];

/** Multiplicadores como texto: 1,5 -> "×1,5". */
export const formatMultiplier = (m: number): string => `×${String(m).replace('.', ',')}`;
