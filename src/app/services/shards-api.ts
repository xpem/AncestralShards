import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AttackRequest, AttackResult, BrewRequest, BrewResult, PotionType, UsePotionResult, ClaimMissionResult, CollectCartResult, CollectionClaimResult, CollectionEntry, ItemStage, MineDepositRequest, MineDepositResult, RotateDepositResult, CraftRequest, DailyClaimResult, DailyMissionType, CraftResult, InventoryRes, DistributeSkillRequest, DistributeSkillResult, MineRequest, MineResult,
  CollectIncursionResult, RecallIncursionResult, SendIncursionRequest, SendIncursionResult, SuggestIncursionResult,
  GolemsWorld, SetNicknameRequest, SetNicknameResult,
  MineVeinResult, OccupyVeinRequest, OccupyVeinResult, SetVeinFeeRequest, SetVeinFeeResult, UpgradeVeinResult, Veins, VeinSort,
  MissionType, OreType, RenameMineRequest, RenameMineResult, SetProductionRequest, SetProductionResult, ShardsState, SkillType, UnlockMineResult, UpgradeCartResult,
} from '../models/shards.model';

/** As rotas do jogo (contrato, seção 3). Sem lógica: quem decide o que fazer com a resposta é a store. */
@Injectable({ providedIn: 'root' })
export class ShardsApi {
  private http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/Shards`;

  state(): Observable<ShardsState> {
    return this.http.get<ShardsState>(`${this.base}/state`);
  }

  mine(mineNumber: number, times?: number): Observable<MineResult> {
    const body: MineRequest | null = times === undefined ? null : { times };
    return this.http.post<MineResult>(`${this.base}/mines/${mineNumber}/mine`, body);
  }

  collectCart(mineNumber: number): Observable<CollectCartResult> {
    return this.http.post<CollectCartResult>(`${this.base}/mines/${mineNumber}/collect-cart`, null);
  }

  setProduction(mineNumber: number, focus: OreType): Observable<SetProductionResult> {
    const body: SetProductionRequest = { focus };
    return this.http.post<SetProductionResult>(`${this.base}/mines/${mineNumber}/production`, body);
  }

  renameMine(mineNumber: number, name: string | null): Observable<RenameMineResult> {
    const body: RenameMineRequest = { name };
    return this.http.post<RenameMineResult>(`${this.base}/mines/${mineNumber}/rename`, body);
  }

  upgradeCart(mineNumber: number): Observable<UpgradeCartResult> {
    return this.http.post<UpgradeCartResult>(`${this.base}/mines/${mineNumber}/upgrade-cart`, null);
  }

  unlockMine(): Observable<UnlockMineResult> {
    return this.http.post<UnlockMineResult>(`${this.base}/mines/unlock`, null);
  }

  distributeSkill(skillType: SkillType): Observable<DistributeSkillResult> {
    const body: DistributeSkillRequest = { skillType };
    return this.http.post<DistributeSkillResult>(`${this.base}/skills/distribute`, body);
  }

  inventory(): Observable<InventoryRes> {
    return this.http.get<InventoryRes>(`${this.base}/inventory`);
  }

  craft(body: CraftRequest): Observable<CraftResult> {
    return this.http.post<CraftResult>(`${this.base}/workshop/craft`, body);
  }

  brew(body: BrewRequest): Observable<BrewResult> {
    return this.http.post<BrewResult>(`${this.base}/workshop/brew`, body);
  }

  usePotion(type: PotionType): Observable<UsePotionResult> {
    return this.http.post<UsePotionResult>(`${this.base}/potions/${type}/use`, null);
  }

  claimMission(missionType: MissionType): Observable<ClaimMissionResult> {
    return this.http.post<ClaimMissionResult>(`${this.base}/missions/${missionType}/claim`, null);
  }

  claimDaily(type: DailyMissionType): Observable<DailyClaimResult> {
    return this.http.post<DailyClaimResult>(`${this.base}/daily/${type}/claim`, null);
  }

  claimDailyChest(): Observable<DailyClaimResult> {
    return this.http.post<DailyClaimResult>(`${this.base}/daily/chest/claim`, null);
  }

  markCardSeen(ore: OreType): Observable<CollectionEntry[]> {
    return this.http.post<CollectionEntry[]>(`${this.base}/collection/${ore}/seen`, null);
  }

  claimCard(ore: OreType, stage: ItemStage): Observable<CollectionClaimResult> {
    return this.http.post<CollectionClaimResult>(`${this.base}/collection/${ore}/${stage}/claim`, null);
  }

  rotateDeposit(id: number): Observable<RotateDepositResult> {
    return this.http.post<RotateDepositResult>(`${this.base}/deposits/${id}/rotate`, null);
  }

  /** Com `preview: true` nada é gravado e a resposta descreve o que aconteceria. */
  attackDeposit(id: number, body: AttackRequest): Observable<AttackResult> {
    return this.http.post<AttackResult>(`${this.base}/deposits/${id}/attack`, body);
  }

  mineDeposit(id: number, times?: number): Observable<MineDepositResult> {
    const body: MineDepositRequest | null = times === undefined ? null : { times };
    return this.http.post<MineDepositResult>(`${this.base}/deposits/${id}/mine`, body);
  }

  /** Com `preview: true` nada é gravado e a resposta descreve o que aconteceria. */
  sendIncursion(id: number, body: SendIncursionRequest): Observable<SendIncursionResult> {
    return this.http.post<SendIncursionResult>(`${this.base}/incursions/${id}/send`, body);
  }

  suggestIncursion(id: number): Observable<SuggestIncursionResult> {
    return this.http.post<SuggestIncursionResult>(`${this.base}/incursions/${id}/suggest`, null);
  }

  recallIncursion(id: number): Observable<RecallIncursionResult> {
    return this.http.post<RecallIncursionResult>(`${this.base}/incursions/${id}/recall`, null);
  }

  collectIncursion(id: number): Observable<CollectIncursionResult> {
    return this.http.post<CollectIncursionResult>(`${this.base}/incursions/${id}/collect`, null);
  }

  golemsWorld(): Observable<GolemsWorld> {
    return this.http.get<GolemsWorld>(`${this.base}/golems/world`);
  }

  /** `oreType` filtra as minas disponíveis pelo minério que produzem. */
  veins(oreType: OreType | null, sort: VeinSort | null = null): Observable<Veins> {
    return this.http.get<Veins>(`${this.base}/veins`, { params: { ...(oreType && { oreType }), ...(sort && { sort }) } });
  }

  setVeinFee(mineNumber: number, feePercent: number): Observable<SetVeinFeeResult> {
    const body: SetVeinFeeRequest = { feePercent };
    return this.http.post<SetVeinFeeResult>(`${this.base}/mines/${mineNumber}/vein-fee`, body);
  }

  upgradeVein(mineNumber: number): Observable<UpgradeVeinResult> {
    return this.http.post<UpgradeVeinResult>(`${this.base}/mines/${mineNumber}/upgrade-vein`, null);
  }

  occupyVein(body: OccupyVeinRequest): Observable<OccupyVeinResult> {
    return this.http.post<OccupyVeinResult>(`${this.base}/veins/occupy`, body);
  }

  mineVein(times: number): Observable<MineVeinResult> {
    const body: MineRequest = { times };
    return this.http.post<MineVeinResult>(`${this.base}/veins/mine`, body);
  }

  mineAbandoned(times: number): Observable<MineVeinResult> {
    const body: MineRequest = { times };
    return this.http.post<MineVeinResult>(`${this.base}/veins/abandoned/mine`, body);
  }

  leaveVein(): Observable<void> {
    return this.http.post<void>(`${this.base}/veins/leave`, null);
  }

  setNickname(nickname: string | null): Observable<SetNicknameResult> {
    const body: SetNicknameRequest = { nickname };
    return this.http.post<SetNicknameResult>(`${this.base}/player/nickname`, body);
  }
}
