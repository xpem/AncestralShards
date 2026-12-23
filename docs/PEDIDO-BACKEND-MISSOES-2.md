# Pedido ao backend — missões das funcionalidades novas

**Situação:** lista aprovada pelo dono em 23/12/2026. Implementada no front e no backend na mesma data, sem migration.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Referências lidas: `MissionCatalog.cs`, `MissionTracker.cs`, `DailyMissionCatalog.cs`, `DailyTracker.cs`, `MineService.cs`, `DepositService.cs`, `PlayerSkillService.cs`, `PlayerService.cs`, `appsettings.json` (`Shards:Balance`), `SIMULACAO-ECONOMIA.md`.

## Motivo
A cadeia termina em `Extractor`. Nada leva o jogador às skills `MaxEnergy`, `GemAttack` e `MaxExploreEnergy`, à regeneração da defesa,
aos níveis 6 e 7 do vagonete nem ao nome das minas. Nas diárias, nenhuma tarefa usa os depósitos.

## Avaliação

| Funcionalidade | Missão? | Motivo |
|---|---|---|
| Skill `MaxEnergy` | Sim | Libera no nível 10 e preenche a espera até os depósitos (nível 14) |
| Skill `GemAttack` | Sim | Mostra que há como baratear os ataques |
| Skill `MaxExploreEnergy` | Sim | Mesma família; útil a quem fica mais de 1 dia fora |
| Defesa que regenera | Sim, indireta | Esgotar um depósito leva mais de um dia e, em geral, obriga a derrubar a defesa de novo. Uma missão só de "derrube outra vez" seria redundante |
| Vagonete níveis 6 e 7 | Sim, no fim da cadeia | Não rende para quem entra todo dia (retorno nulo), então não pode travar outras missões. Serve de meta longa e ralo de quartzo |
| Renomear mina | Sim, opcional | Grátis e fácil de não notar. Só XP |
| "Melhor combinação" e tela de resultado do ataque | Não | São ajudas de tela; o servidor não as enxerga |

## Missões da cadeia

`MissionType` é gravado no banco: usar valores novos (24 em diante) e não renumerar.

| Valor | `MissionType` | Nome | Descrição | Meta | Posição na cadeia | Recompensa |
|---|---|---|---|---|---|---|
| 24 | `NameMine` | Batismo | Dê um nome a uma de suas minas. | 1 | depois de `ThirdMine` | 10 XP |
| 25 | `MaxEnergyTraining` | Fôlego Extra | Gaste um ponto de habilidade em Energia máxima (MaxEnergy). Exige um nível mínimo do jogador. | 1 | depois de `FacetBatch`, antes de `OpenDeposits` | 40 XP + 200 Quartzo |
| 26 | `DepositDepleted` | Até a Última Pedra | Esgote o estoque de um depósito. Se a defesa voltar, ataque de novo. | 1 | depois de `Extractor` | 120 XP + 1.500 Quartzo |
| 27 | `GemAttackTraining` | Gemas Afiadas | Gaste um ponto de habilidade em Ataque das gemas (GemAttack). | 1 | depois de `DepositDepleted` | 50 XP + 700 Quartzo |
| 28 | `MaxExploreTraining` | Explorador Incansável | Gaste um ponto de habilidade em Exploração máxima (MaxExploreEnergy). | 1 | depois de `GemAttackTraining` | 50 XP + 300 Quartzo |
| 29 | `CartLevel6` | Vagonete de Longo Curso | Leve o vagonete de uma de suas minas ao nível 6. | 1 | última | 150 XP + 2.000 Quartzo |

As recompensas são sugestão, no padrão atual (só XP e quartzo). Os 700 de quartzo de `GemAttackTraining` pagam uma gema facetada, para testar o bônus.

**Os pontos de habilidade bastam.** A cadeia até `OpenDeposits` pede 12 pontos já contando `MaxEnergy` (`MineSlots` 2, `CartCapacity` 3, `DoubleDrop` 3,
`Workshop` 2, `MaxEnergy` 1, `Deposits` 1), e o nível 14 dá 14. Os outros 2 vão para `GemAttack` e `MaxExploreEnergy`. `CartLevel6` pede mais 3.

### Condições e pontos de avanço

| Missão | `IsSatisfied` | Onde avaliar |
|---|---|---|
| `NameMine` | alguma mina com `Name` não nulo | `MineService.RenameAsync` |
| `MaxEnergyTraining`, `GemAttackTraining`, `MaxExploreTraining` | nível da skill >= 1 | lista de tipos em `PlayerSkillService.DistributeAsync` |
| `DepositDepleted` | algum depósito com `Status == Depleted` | `DepositService.MineAsync`, quando `depleted` |
| `CartLevel6` | alguma mina com `CartLevel >= 6` | lista de tipos em `MineService.UpgradeCartAsync` |

- `GetAttackedDepositsAsync` já traz os depósitos esgotados de qualquer semana, então a condição de `DepositDepleted` não pede consulta nova.
- **Mudança de contrato:** `RenameMineRes` ganha `missions: Mission[]`. Hoje a rota devolve só `mine` e o plano diz que ela não mexe em missões.
- Apagar o nome da mina depois de concluir `NameMine` não desfaz a missão.

### Jogadores que já passaram desses pontos
`CreateMissingNext` já cobre. Quem resgatou `ThirdMine` ou `FacetBatch` recebe `NameMine` ou `MaxEnergyTraining` no próximo `GET /state`, em paralelo com a
missão atual; quem resgatou `Extractor` recebe `DepositDepleted`. Se a condição já vale, a missão nasce concluída. Não precisa de migration.

## Missão diária

| Valor | `DailyMissionType` | Nome | Descrição | Meta | Recompensa |
|---|---|---|---|---|---|
| 8 | `Explore` | Expedição do Dia | Gaste 20 pontos de energia de exploração extraindo de depósitos. | 20 | 15 XP + 100 Quartzo |

- **Só entra no sorteio** se o jogador tiver um depósito `Open` com `rules.CurrentDefense(d) == 0` e estoque para pelo menos 20 pontos
  (`StockRemaining >= 20 x UnitsPerEnergy`). Sem isso, a tarefa poderia ser impossível no dia e travar o baú.
- `DailyFacts` ganha esse dado. Em `PlayerService`, os depósitos são lidos depois das diárias: a leitura precisa vir antes.
- Avança em `DepositService.MineAsync` com `cost` (pontos cobrados). O gasto com contra-ataque não conta.
- **Mudança de contrato:** `MineDepositRes` ganha `dailyMissions: DailyMission[]`, como em `mine` e `collect-cart`.
- Não sugiro diária de atacar: gastaria gemas caras todo dia só para cumprir a tarefa.

## Testes
- Atualizar em `GameRulesTests` a ordem esperada da cadeia e o teste que afirma que `Extractor` é a última.
- Cada missão nova: avanço pela ação, criação já concluída e chegada a quem já resgatou a anterior.
- `Explore`: fora do sorteio sem depósito derrubado, com a defesa regenerada ou com pouco estoque; avanço pelos pontos cobrados.

## Impacto no front (já feito)
- `shards.model.ts`: valores novos em `MissionType` e `DailyMissionType`; `missions` em `RenameMineResult`; `dailyMissions` em `MineDepositResult`.
- `mission-list.ts`: as três missões de skill em `SKILL_POINT_MISSIONS` e `GATED_SKILL`; `DepositDepleted` em `DEPOSIT_MISSIONS`.
- `game.store.ts`: mesclar as missões em `renameMine` e as diárias em `mineDeposit`.
- `docs/CONTRATO-FRONT.md`: registrar os campos e tipos novos.

Nome, descrição, meta e recompensa continuam vindo da API.
