import { HttpErrorResponse } from '@angular/common/http';
import { SHARDS_ERROR_CODES, ShardsError, ShardsErrorCode } from '../models/shards.model';

/** Mapa único `code` → texto amigável (contrato, seção 5). */
/** `Record<ShardsErrorCode, …>`: o compilador exige texto para todo código do contrato. */
const MESSAGES: Record<ShardsErrorCode, string> = {
  PlayerNotFound: 'Jogador não encontrado.',
  MineNotFound: 'Você ainda não tem esta mina.',
  NotEnoughEnergy: 'Energia insuficiente.',
  CartEmpty: 'O vagonete está vazio.',
  CartFull: 'O vagonete está cheio. Colete antes de minerar.',
  NoSkillPoints: 'Sem pontos de habilidade.',
  SkillMaxLevel: 'A habilidade já está no máximo.',
  InvalidSkill: 'Habilidade inválida.',
  NotEnoughResources: 'Recursos insuficientes.',
  NoMoreMines: 'Não há mais minas disponíveis.',
  MineSlotsFull: 'Sem espaço para uma nova mina. Use um ponto de habilidade em Minas.',
  CartUpgradeLocked: 'Use um ponto de habilidade em Vagonete para liberar este nível.',
  CartMaxLevel: 'Vagonete no nível máximo.',
  MissionNotCompleted: 'A missão ainda não foi concluída.',
  MissionNotFound: 'Missão não encontrada.',
  MissionAlreadyClaimed: 'Recompensa já resgatada.',
  InvalidTimes: 'Quantidade inválida (1 a 100).',
  InvalidProduction: 'Tipo de produção inválido.',
  SameProduction: 'A mina já produz este minério.',
  InvalidGem: 'Gema inválida.',
  InvalidStage: 'Etapa de lapidação inválida.',
  WorkshopLocked: 'Libere esta lapidação com a habilidade Oficina.',
  DailyNotFound: 'Esta missão do dia não está mais disponível.',
  DailyNotCompleted: 'A missão do dia ainda não foi concluída.',
  DailyAlreadyClaimed: 'Recompensa do dia já resgatada.',
  ChestNotReady: 'Resgate todas as missões do dia para abrir o baú.',
  ChestAlreadyClaimed: 'O baú de hoje já foi resgatado.',
  ConcurrencyConflict: 'Tente novamente.',
  DepositNotFound: 'Depósito não encontrado.',
  DepositNotRotatable: 'Só um depósito intocado pode ser trocado.',
  DepositExpired: 'Esta oferta expirou: uma nova semana começou.',
  DepositDefenseBroken: 'A defesa deste depósito já foi derrubada. Pode extrair.',
  DepositDepleted: 'Este depósito já se esgotou.',
  TooManyOpenDeposits: 'Você já tem o máximo de depósitos abertos. Esgote um antes de atacar outro.',
  NotEnoughExploreEnergy: 'Energia de exploração insuficiente. Leve gemas de defesa ou espere regenerar.',
  InvalidAttack: 'Ataque inválido: escolha gemas atacantes que causem dano.',
  DepositDefenseActive: 'Derrube a defesa do depósito antes de extrair.',
  InvalidMineName: 'Nome inválido: use até 20 caracteres.',
  InvalidPotion: 'Poção inválida.',
  PotionLocked: 'Libere esta poção com a habilidade Alquimia.',
  PotionNotOwned: 'Você não tem esta poção.',
  PotionDailyLimit: 'Você já usou todas as poções de hoje.',
  EnergyFull: 'A energia já está cheia.',
  InvalidCard: 'Carta inválida.',
  CardNotObtained: 'Você ainda não obteve esta carta.',
  CardAlreadyClaimed: 'A recompensa desta carta já foi resgatada.',
  IncursionNotFound: 'Rota não encontrada.',
  IncursionExpired: 'Esta rota expirou: uma nova semana começou.',
  IncursionLocked: 'Libere esta rota com a habilidade Incursões.',
  IncursionAlreadyDone: 'Você já fez esta rota nesta semana.',
  GolemBusy: 'O golem está ocupado. Colete a incursão dele antes de enviar outra.',
  InvalidSupplies: 'Com esta carga o golem não vence nem a primeira câmara.',
  IncursionNotRunning: 'O golem não está nesta rota.',
  IncursionNotFinished: 'O golem ainda não voltou.',
  GolemOverloaded: 'Gemas demais: o golem não aguenta esta carga.',
  InvalidNickname: 'Apelido inválido: use de 3 a 20 letras ou números.',
  NicknameTaken: 'Este apelido já está em uso.',
  VeinNotFound: 'Mina não encontrada.',
  VeinOccupied: 'Outro minerador chegou primeiro. Escolha outra mina.',
  VeinRecovering: 'O veio ainda está se recuperando. Escolha outra mina.',
  OwnVein: 'Você não pode minerar o veio da sua própria mina.',
  NoVein: 'Você não está em nenhuma mina. Escolha uma para minerar.',
  InvalidVeinFee: 'Essa taxa não é permitida. Escolha um valor da lista.',
  VeinFeeChanged: 'O dono mudou a taxa desta mina. Confira o novo valor antes de entrar.',
  VeinUpgradeLocked: 'Use um ponto em Veio Profundo para liberar este nível do veio.',
  VeinMaxLevel: 'O veio desta mina já está no nível máximo.',
  AbandonedMineClosed: 'A mina abandonada fechou: há outra mina para você minerar.',
  SkillLocked: 'Esta habilidade ainda não está liberada: falta nível do jogador ou outra habilidade. O ponto não foi gasto.',
};

const isKnownCode = (code: string): code is ShardsErrorCode => (SHARDS_ERROR_CODES as readonly string[]).includes(code);

/** Texto amigável para um código do servidor (erro ou `blocker` da prévia); código desconhecido volta como veio. */
export function messageForCode(code: string, fallback?: string): string {
  return isKnownCode(code) ? MESSAGES[code] : (fallback ?? 'Não foi possível concluir a ação.');
}

export interface DescribedError {
  status: number;
  code: string | null;
  message: string;
}

const isShardsError = (body: unknown): body is ShardsError =>
  typeof body === 'object' && body !== null && typeof (body as ShardsError).code === 'string';

export function describeError(err: unknown): DescribedError {
  if (!(err instanceof HttpErrorResponse)) {
    return { status: 0, code: null, message: 'Erro inesperado. Tente novamente.' };
  }
  const { status } = err;
  if (status === 0) return { status, code: null, message: 'Sem conexão com o servidor.' };
  if (status === 401) return { status, code: null, message: 'Sessão expirada. Entre novamente.' };
  if (status === 429) return { status, code: null, message: 'Muitas ações em pouco tempo. Aguarde um instante.' };

  if (isShardsError(err.error)) {
    const { code, message } = err.error;
    return { status, code, message: messageForCode(code, message) };
  }
  // 400 sem `code` é do ASP.NET (JSON malformado): pedido inválido.
  if (status === 400) return { status, code: null, message: 'Pedido inválido.' };
  return { status, code: null, message: 'Erro inesperado. Tente novamente.' };
}
