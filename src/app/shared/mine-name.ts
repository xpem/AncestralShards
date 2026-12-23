import { MineState } from '../models/shards.model';

/** Limite de caracteres do nome da mina, igual ao do servidor (validação de texto, não balanceamento). */
export const MINE_NAME_MAX = 20;

/** Nome que identifica a mina na tela: o escolhido pelo jogador ou "Mina N". */
export function mineLabel(mine: Pick<MineState, 'mineNumber' | 'name'>): string {
  return mine.name || `Mina ${mine.mineNumber}`;
}

/** Mesma normalização do servidor: sem espaços nas pontas nem repetidos; vazio vira `null` (volta ao padrão). */
export function normalizeMineName(text: string): string | null {
  return text.trim().replace(/\s+/g, ' ') || null;
}
