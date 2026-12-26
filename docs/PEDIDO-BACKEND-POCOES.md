# Pedido ao backend: poções de energia

**Situação:** implementado no backend e no front em 24/12/2026, testado no banco local. Os números passaram pela simulação e não mudaram (`Shards/Docs/SIMULACAO-ECONOMIA.md`, seção "Poções de energia"; o item 4 da seção 9, depósitos por semana, não foi simulado). Falta o dono aplicar a migration `AddPotions` em produção antes de publicar o backend.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Referências lidas: `GameBalanceOptions.cs` e o validador, `GameRules.cs`, `WorkshopService.cs`, `MineService.cs`, `PlayerSkillService.cs`, `PlayerDTO.cs`, `ShardsDbctx.cs`, `ShardsController.cs`, `appsettings.json` e `SIMULACAO-ECONOMIA.md`.

## 1. Objetivo

O jogador mistura gemas brutas na Oficina e cria poções que recuperam energia de mineração ou de exploração.

- **Dar destino às gemas brutas:** a simulação aponta que cerca de 95% delas sobram.
- **Transformar gema que sobra em quartzo que falta:** por isso, **nenhuma receita cobra quartzo**.
- **Dar outro uso à ametista:** hoje ela só serve lapidada, quase só como defesa nos depósitos difíceis.

## 2. Regras

| Poção (`PotionType`) | Mistura (gemas brutas) | Recupera | Nível da Alquimia |
|---|---|---|---|
| Mineração (`Mining` = 1) | 60 rubis + 60 safiras | 50 de mineração | 1 |
| Exploração (`Explore` = 2) | 40 safiras + 40 esmeraldas | 24 de exploração | 2 |
| Elixir Ancestral (`Ancestral` = 3) | 50 rubis + 50 safiras + 50 esmeraldas + 20 ametistas | 75 de mineração + 36 de exploração | 3 |

### Criar
- Instantâneo, sem risco e sem limite por dia. As poções ficam guardadas, sem validade.
- Exige a skill `Alchemy` no nível da receita. Aceita `times` de 1 a 100, como o `craft`.

### Usar
- **Limite de 3 usos por barra por dia do jogo** (era 1 até 26/12/2026; `DailyDay`, a mesma virada das diárias).
- O Elixir gasta o uso **das duas** barras, então substitui as outras poções no dia, não soma. Se uma delas já foi usada, ele é recusado.
- **Nunca passa do teto da barra.** O excesso é perdido, e o front avisa antes.
- Com a barra cheia, a poção é recusada e não é gasta. O Elixir só é recusado por isso quando **as duas** barras estão cheias.
- Usar não exige a skill: basta ter a poção.

### Skill nova `Alchemy` (`SkillType` = 9, 3 níveis, 1 ponto por nível)

| Nível | Libera | Nível do jogador | Outra skill |
|---|---|---|---|
| 1 | Mineração | 10 | `Workshop` 1 |
| 2 | Exploração | 14 | `Deposits` 1 |
| 3 | Elixir Ancestral | 20 | `Deposits` 3 (a que libera a ametista) |

O total de pontos de habilidade passa de 42 para 45.

## 3. Por que estes números

- **Sem ciclo infinito na mineração.** O máximo por ponto de energia é 1,75 minério (drop duplo no nível 5), com 90% de gema. Assim, 50 de energia rendem até ~79 gemas, contra 120 gastas; 75 rendem até ~118, contra 150 gemas comuns.
- **Ganho de quartzo pequeno.** 50 de energia dão de 50 quartzos (sem drop duplo) a ~88 (no máximo).
- **O XP é o maior risco.** Só a mineração ativa dá XP nas minas: 50 de energia dão 50 XP em quartzo e ~140 numa mina de gema. O jogador diário ganha cerca de 150 XP por dia, por isso o limite diário é indispensável.
- **Na exploração, a receita não basta como freio.** 24 pontos extraem até 144 safiras e 36 extraem até 36 ametistas, mais do que as receitas gastam. Quem segura é o limite diário e o estoque do depósito.
- **O teto protege o combate.** O teto da exploração (108) fica abaixo dos 120 que o contra-ataque difícil custa sem defesa. Passar dele tiraria a função das gemas de defesa.

## 4. API

### Rota `POST /Shards/workshop/brew`
Corpo: `{ "type": "Mining", "times": 1 }` (`times` opcional, padrão 1).

```json
{
  "brewed": { "type": "Mining", "quantity": 1 },
  "spent": [
    { "oreType": "Ruby", "stage": "Raw", "quantity": 60 },
    { "oreType": "Sapphire", "stage": "Raw", "quantity": 60 }
  ],
  "inventory": { "items": [] },
  "potions": {},
  "missions": [],
  "dailyMissions": []
}
```
`inventory` é o inventário completo, como no `craft`. `potions` tem o formato de `state.potions`. `missions` e `dailyMissions` trazem as que mudaram (seção 7).

Validação, nesta ordem: `InvalidPotion`, `InvalidTimes`, jogador, `PotionLocked`, `NotEnoughResources`. Em erro, nada é gravado.

### Rota `POST /Shards/potions/{type}/use`
Sem corpo. Usa 1 poção por chamada.

```json
{ "type": "Mining", "energyGained": 50, "exploreEnergyGained": 0, "player": {}, "potions": {}, "missions": [] }
```
`energyGained` e `exploreEnergyGained` trazem o que **entrou de fato** na barra, já descontado o excesso.

Validação, nesta ordem: `InvalidPotion`, jogador, `PotionNotOwned`, `PotionDailyLimit`, `EnergyFull`.

### Campo `potions` em `GET /Shards/state`
Sempre presente, mesmo sem a skill, para o front mostrar as receitas travadas.

```json
"potions": {
  "energyUsesLeft": 1,
  "exploreUsesLeft": 1,
  "resetsAtUtc": "2026-12-25T03:00:00Z",
  "items": [
    {
      "type": "Mining", "level": 1, "energy": 50, "exploreEnergy": 0,
      "cost": [ { "oreType": "Ruby", "quantity": 60 }, { "oreType": "Sapphire", "quantity": 60 } ],
      "quantity": 0, "skillAllows": false, "canAfford": false
    }
  ]
}
```
- `quantity`: poções guardadas.
- `skillAllows`: a skill já permite a receita.
- `canAfford`: há gemas para 1 poção, sem considerar a skill.

### Erros novos (HTTP 400)

| Código | Quando | Mensagem sugerida |
|---|---|---|
| `InvalidPotion` = 40 | tipo ausente ou desconhecido | "Poção inválida." |
| `PotionLocked` = 41 | skill abaixo do nível da receita | "Libere esta poção com a habilidade Alquimia." |
| `PotionNotOwned` = 42 | nenhuma poção desse tipo guardada | "Você não tem esta poção." |
| `PotionDailyLimit` = 43 | sem uso restante em alguma barra que a poção recupera | "Você já usou a poção de hoje." |
| `EnergyFull` = 44 | todas as barras que a poção recupera estão cheias | "A energia já está cheia." |

## 5. Configuração (`Shards:Balance`)

```json
"Potions": {
  "UsesPerBarPerDay": 1,
  "Recipes": [
    { "Type": "Mining", "Level": 1, "Energy": 50, "ExploreEnergy": 0,
      "Cost": [ { "Ore": "Ruby", "Quantity": 60 }, { "Ore": "Sapphire", "Quantity": 60 } ] },
    { "Type": "Explore", "Level": 2, "Energy": 0, "ExploreEnergy": 24,
      "Cost": [ { "Ore": "Sapphire", "Quantity": 40 }, { "Ore": "Emerald", "Quantity": 40 } ] },
    { "Type": "Ancestral", "Level": 3, "Energy": 75, "ExploreEnergy": 36,
      "Cost": [ { "Ore": "Ruby", "Quantity": 50 }, { "Ore": "Sapphire", "Quantity": 50 },
                { "Ore": "Emerald", "Quantity": 50 }, { "Ore": "Amethyst", "Quantity": 20 } ] }
  ]
}
```
Em `SkillRequirements`, as três entradas da tabela da skill `Alchemy`.

O validador deve exigir:
- `UsesPerBarPerDay` de pelo menos 1.
- Tipo sem repetição e `Level` de pelo menos 1.
- `Energy` e `ExploreEnergy` não negativos, com ao menos um maior que 0.
- Pelo menos **2 minérios diferentes** por receita, sem repetição e com `Quantity` maior que 0.
- `Alchemy` no `switch` do nível máximo em `ValidateSkillRequirements`.

## 6. Modelo de dados e services

- **Tabela nova `Potion`** (`PotionDTO`): `Id`, `PlayerId`, `PotionType`, `Quantity`, `Version`. Índice único em (`PlayerId`, `PotionType`), exclusão em cascata e `ConfigureVersion`, como em `InventoryItem`. Não usar `OreType`: todo minério precisa de uma entrada no catálogo, e poção não é minério.
- **Colunas novas em `Player`:** `PotionDay` (`DateOnly?`), `EnergyPotionUses` e `ExplorePotionUses` (`int`, padrão 0). Se `PotionDay` não for o `DailyDay` atual, os usos valem 0; ao usar, zerar os dois antes de somar.
- **Migration** `AddPotions`. O dono aplica no banco.
- **`GameRules.MaxSkillLevel`:** `Alchemy` é o maior `Level` das receitas.
- **`PotionService`** com `BrewAsync` e `UseAsync`, dentro de `ConcurrencyRetry.RunAsync`. A criação segue o `WorkshopService`, com `InventoryItemService.Remove` para o custo.
- **Ao usar:** primeiro regenerar a barra (`RegenerateMainEnergy` ou `RegenerateExploreEnergy`), depois somar até o teto. Gravar o `LastUpdateUtc` devolvido pela regeneração, para não perder o resto parcial do próximo ponto.

## 7. Missões

A cadeia é linear: uma missão que o jogador não consegue cumprir trava as seguintes. Por isso, cada uma entra depois do ponto em que já dá para fazê-la.

### Cadeia principal

| `MissionType` | Nome | Pede | Posição | Recompensa sugerida |
|---|---|---|---|---|
| `AlchemyTraining` = 30 | Aprendiz de Alquimista | 1 ponto na skill Alquimia | depois de `MaxEnergyTraining` | 40 XP + 200 quartzos |
| `FirstBrew` = 31 | Primeira Mistura | criar 1 poção | depois de `AlchemyTraining` | 50 XP + 300 quartzos |
| `FirstPotion` = 32 | Primeiro Gole | usar 1 poção | depois de `FirstBrew` | 40 XP + 200 quartzos |
| `AncestralBrew` = 33 | Segredo Ancestral | criar 1 Elixir Ancestral | depois de `MaxExploreTraining` e antes de `CartLevel6` | 120 XP + 1.500 quartzos |

- **Condições que não se desfazem** (`IsSatisfied`), para quem fez a ação antes de a missão chegar:
  - `AlchemyTraining`: skill no nível 1 ou maior.
  - `FirstBrew`: existe alguma linha em `Potion`, mesmo com quantidade 0.
  - `FirstPotion`: `Player.PotionDay` não é nulo.
  - `AncestralBrew`: existe a linha do Elixir em `Potion`.
- `MissionFacts` ganha as poções e o `PotionDay`. O `GET /state` e o resgate de missão precisam preenchê-los.
- `AlchemyTraining` entra na lista de missões de skill do `PlayerSkillService`.
- `CartLevel6` continua fechando a cadeia. Jogadores antigos recebem as novas por `CreateMissingNext`, sem migration.

### Diária `Brew` (`DailyMissionType` = 9)
"Alquimia do Dia": crie 1 poção. Recompensa sugerida: 15 XP + 100 quartzos.

Só entra no sorteio se, naquele momento, o jogador tem a skill e gemas para pelo menos uma receita liberada. Sem isso, a diária poderia travar o baú. Não criar uma diária de **usar** poção, porque ela dependeria de a barra não estar cheia.

## 8. Testes sugeridos (`ShardsTests`)

- Criar debita as gemas e soma a poção; `times` multiplica o custo.
- Faltando uma das gemas, nada é debitado.
- Gemas polidas e facetadas não contam para a receita.
- Sem a skill no nível, `PotionLocked`, sem cobrar.
- Usar soma à energia **já regenerada**, respeita o teto (inclusive o aumentado por skill) e preserva o resto parcial do relógio.
- Barra cheia dá `EnergyFull` e mantém a poção e o uso do dia.
- O segundo uso na mesma barra dá `PotionDailyLimit`; poções de barras diferentes podem ser usadas no mesmo dia.
- O Elixir gasta os dois usos, é recusado se um deles já acabou e funciona com só uma das barras cheia.
- Os usos voltam na virada do `DailyDay`, não à meia-noite UTC.
- Dois usos simultâneos gastam só uma poção e um uso.
- As quatro missões concluem pela ação e nascem concluídas para quem já a fez, inclusive depois de gastar todas as poções.
- Quem já tinha resgatado `MaxEnergyTraining` ou `MaxExploreTraining` recebe a missão nova no próximo `GET /state`.
- A diária `Brew` não é sorteada sem a skill nem sem gemas para uma receita liberada.
- **Contra ciclo infinito, sobre o `appsettings.json` real:** em toda receita com `Energy`, a soma das gemas comuns (`Kind` = `Gem`) supera o máximo de gemas que essa energia rende com o drop duplo no nível máximo.

## 9. Simulação antes de fixar os números

Incluir em `Tools/simulate_economy.py` a skill e o uso das poções, nos três perfis de visita (4 vezes por dia, 1 vez por dia e a cada 2 dias). Comparar com e sem poções:

1. **XP e nível por dia**, com a mineração ativa em quartzo e em gema. É o ponto mais sensível.
2. **Quartzo por dia.** A estimativa para o diário com 5 minas é de 5% a 10% a mais.
3. **Gemas brutas acumuladas:** quanto da sobra as poções consomem e a partir de que dia a receita cabe na produção.
4. **Depósitos esgotados por semana** com a exploração extra.

Se o XP disparar, a primeira alavanca é reduzir a energia recuperada, não encarecer a receita.

**Atenção:** partes da documentação estão desatualizadas em relação ao `appsettings.json`. A Oficina hoje cobra 25 e 625 quartzos (os documentos citam 100 e 400) e abre nos níveis 4 e 7 do jogador (os documentos citam 10 e 14).

## 10. Impacto no front (depois do backend)

- **Models e service:** `PotionType`, `Alchemy` em `SkillType`, `state.potions?`, `brew()`, `usePotion()` e os cinco textos de erro. Sem `potions` na resposta (servidor antigo), nada aparece.
- **Oficina (`workshop.ts`):** seção "Poções" com receita, quantidade guardada, o que falta e botão Criar. `data-ui`: `potion-Mining`, `potion-Mining-brew-btn`.
- **Barras (`energy-bar.ts` e `explore-bar.ts`):** botão com a quantidade guardada. `data-ui`: `energy-potion-btn` e `explore-potion-btn`. Se já foi usada hoje, mostrar quando volta (`resetsAtUtc`).
- **Elixir:** usado pela seção "Poções" (`potion-Ancestral-use-btn`), porque mexe nas duas barras.
- **Aviso de desperdício:** pedir confirmação quando a poção não couber inteira na barra.
- **Mineração pendente:** o front agrupa cliques antes de enviar. Antes de usar uma poção, enviar o que estiver pendente; senão o servidor vê a barra mais cheia do que a tela mostra e desperdiça energia ou responde `EnergyFull`.
- **Skills (`skills.ts` e `deposit-info.ts`):** nome "Alquimia" e descrição dos níveis.
- **Missões:** os quatro `MissionType` e a diária `Brew` nos models. Em `mission-list.ts`, `AlchemyTraining` em `SKILL_POINT_MISSIONS` e em `GATED_SKILL`. Mesclar `missions` e `dailyMissions` das respostas.

## 11. Também atualizar

`Shards/Shards.http` (as duas rotas), `Shards/Docs/PLANO.md` (as regras) e `Shards/Docs/SIMULACAO-ECONOMIA.md` (os resultados).

## 12. Fora desta versão

- **Moer gemas em pó.** Adiado: as receitas usam gemas brutas direto. Volta à pauta se surgirem mais usos para o pó.
- **Baixar o custo da faceta** para aliviar a falta de quartzo. Tratar em separado, para dar para medir o efeito de cada mudança.
- Poção que dobra o quartzo e venda de poções.
