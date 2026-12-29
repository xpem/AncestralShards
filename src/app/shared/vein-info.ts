import { AvailableVein } from '../models/shards.model';

/** Como a mina de outro jogador aparece na tela. O nome dado pelo dono não vem do servidor: só ele o vê. */
export const veinLabel = (v: Pick<AvailableVein, 'mineNumber' | 'owner'>): string => `Mina ${v.mineNumber} de ${v.owner.name}`;

/** Identificador da mina nas listas: o dono e o número, já que o servidor não expõe o id. */
export const veinKey = (v: Pick<AvailableVein, 'mineNumber' | 'owner'>): string => `${v.owner.publicId}-${v.mineNumber}`;

/** `undefined` = servidor antigo, sem taxa: nada a mostrar. */
export const feeText = (percent: number | undefined): string => (percent === undefined ? '' : percent > 0 ? `taxa de ${percent}%` : 'sem taxa');

export const veinPercent = (v: Pick<AvailableVein, 'remaining' | 'capacity'>): number => (v.capacity > 0 ? (v.remaining / v.capacity) * 100 : 0);
