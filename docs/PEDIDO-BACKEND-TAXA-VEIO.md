# Pedido ao backend: taxa de exploração e Veio Profundo

**Situação:** desenho e números (seção 3) aprovados pelo dono em 29/12/2026. Backend pronto no branch `claude/shards-taxa-veio` (commit `1cf8dcd`, sem push) e tela do front implementada, ambos fora de produção. **Ajuste aprovado depois:** a taxa padrão passa de 0% para 5% (seção 14), pronta no commit `f9072c4` do mesmo branch.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Continua `docs/PEDIDO-BACKEND-VEIOS.md` (seção 12) e parte do commit `4befd16`.
Referências lidas: `VeinService.cs`, `ActiveMining.cs`, `MineService.cs`, `GameRules.cs` (região Veios), `MineVeinDTO.cs`, `VeinRes.cs`, `ShardsMapper.cs`, `MissionCatalog.cs`, `ShardsErrorCode.cs`, `appsettings.json` e `simulate_economy.py`.

## 1. Objetivo

- **Taxa:** o dono da mina recebe uma parte do minério que o visitante extrai do veio.
- **Veio Profundo:** o dono amplia o veio das próprias minas, o que atrai mais visitantes.

As duas entram juntas: sem a taxa, o dono não ganharia nada ao ampliar o veio.

## 2. Regras

### Taxa
- O dono escolhe a taxa **de cada mina**, em número inteiro de 0% a 10%. O padrão é 5% (seção 14). Mudar é grátis.
- **Sai do minério do visitante.** O jogo não cria minério para pagar o dono.
- Incide só sobre o **minério base**. O extra do Drop duplo fica inteiro com o visitante.
- É **fixada na ocupação**, como `OccupantOre`: a mudança do dono vale para o próximo visitante.
- **XP, missões e diárias do visitante** contam o total minerado, sem desconto.
- A **mina abandonada** não cobra taxa.
- O minério da taxa fica guardado na mina, **fora do vagonete**, e o dono o recebe ao coletar. Não ocupa espaço nem tem limite próprio: o veio já limita quanto se acumula.

### Fração da taxa
Com 10%, uma mineração sozinha deve 0,1 minério. A mina guarda o que falta em centésimos (`FeeProgress`). Para cada minério **base** sorteado:

1. some a taxa a `FeeProgress`;
2. se chegar a 100, esse minério vai para o dono, e `FeeProgress` perde 100.

**`FeeProgress` não zera quando o visitante sai.** Se zerasse, bastaria minerar 9 vezes, sair e ocupar de novo para nunca pagar.

### Veio Profundo
- Skill nova `VeinCapacity` (`SkillType` = 12), com 3 níveis e 1 ponto por nível.
- Funciona como o vagonete: a skill é o teto, e o quartzo paga a ampliação **em cada mina**.
- A **recuperação acompanha o tamanho**: qualquer veio enche em 3 dias livre. Com 300, são os 100 por dia de hoje.
- Para reabrir, continua valendo metade do veio, agora calculada **pelo tamanho de cada mina**.
- Pode ampliar com alguém minerando. O visitante aproveita na hora.
- A ampliação soma ao veio a diferença de tamanho (de 300 para 400, +100).

## 3. Números

| Nível | Tamanho do veio | Custo por mina |
|---|---|---|
| 0 | 300 | — |
| 1 | 400 | 100 quartzos |
| 2 | 500 | 200 quartzos |
| 3 | 600 | 300 quartzos |

Requisito do nível 1: **jogador nível 12** e `MineSlots` no nível 2 (três minas). O nível 12 fica entre a Alquimia (10) e os Depósitos (14).

### O que a simulação mostrou

30 jogadores, 60 dias, medido do dia 21 em diante, média de 6 execuções, com as mesmas suposições do pedido dos veios. Quase todos já têm 5 minas nesse período.

**Taxa, com todos cobrando 10%** (minérios por dia):

| Visitas | Recebe | Paga | Saldo |
|---|---|---|---|
| 4 por dia | 18 | 40 | −22 |
| 1 por dia | 18 | 15 | +3 |
| 1 a cada 2 dias | 16 | 7 | +9 |

- A taxa transfere um pouco de quem joga mais para quem joga menos. O valor é pequeno: uma mina produz cerca de 475 por dia no vagonete, se for coletada a tempo.
- **Como as minas são disputadas, cobrar sempre rende mais que não cobrar.** É provável que quase todos cobrem perto do teto, e o teto passa a ser, na prática, a taxa do jogo.

**Veio Profundo, com 30% dos jogadores ampliando as 5 minas:**

| Tamanho | Minerado por dia nas minas de quem ampliou | Nas de quem não ampliou |
|---|---|---|
| 400 | 340 | 113 |
| 500 | 358 | 106 |
| 600 | 384 | 96 |
| ninguém amplia | — | 176 |
| todos com 600 | 176 | — |

- **O ganho é relativo.** O total minerado depende da energia; a ampliação só muda em quais minas. Se todos ampliarem, ninguém recebe mais, mas as trocas de mina caem de 5,3 para 2,1 por semana.
- **O nível 1 concentra quase todo o ganho**, porque já põe a mina no topo da lista. Por isso são 3 níveis de +100, e não 5 de +50.
- **O custo precisa ser baixo.** Com 10% de taxa, o nível 1 rende cerca de 4,5 minérios a mais por dia em cada mina e se paga em umas 3 semanas. Com os preços do vagonete (300 a 13.000), levaria meses ou anos.
- **Recuperação fixa em 100 por dia** reduziria os 384 para 302.

**O que não foi simulado:** iniciantes com uma mina só, jogadores que evitam minas com taxa alta, e quem não tem minas de gema. Antes de fixar os números, leve a taxa e os níveis para `simulate_economy.py` (`VeinWorld`).

## 4. API

### `POST /Shards/mines/{mineNumber}/vein-fee`
Corpo `{ "feePercent": 10 }`. Resposta `{ "mine": MineStateRes }`. Fora de 0 ao teto, `InvalidVeinFee`.

### `POST /Shards/mines/{mineNumber}/upgrade-vein`
Sem corpo. Resposta no formato de `UpgradeCartRes`, sem `collected`: `{ mine, spent, inventory, missions }`.

### `POST /Shards/veins/occupy`: campo novo `feePercent`
```json
{ "ownerId": "…", "mineNumber": 2, "feePercent": 10 }
```
É a taxa que o jogador **viu na tela**. Se a mina cobra outra agora, `VeinFeeChanged`, sem ocupar. Ausente vale 0: um front antigo, que não mostra a taxa, nunca entra em mina que cobra.

### `POST /Shards/veins/mine`
- `drops`: o que entrou no inventário, **já sem a taxa**.
- `fee` (novo, `OreAmountRes[]`): o que foi para o dono; `[]` se nada.
- `mined`, `doubleDrops` e `xpGained` não mudam. Na mina abandonada, `fee` vem `[]`.

### `POST /Shards/mines/{mineNumber}/collect-cart`
- Entrega também a taxa guardada, num campo novo `fee`. `collected` e `total` continuam sendo só do vagonete.
- `CartEmpty` só quando não há vagonete **nem** taxa.
- Só com taxa, sem nada no vagonete, a coleta **não** conta na diária `Cart`. A taxa nunca conta para `FullCart`.

### Campos novos nas respostas

| Onde | Campo |
|---|---|
| Minas disponíveis e `currentVein` | `feePercent` (na ocupada, a taxa fixada) |
| `vein` de cada mina própria | `feePercent`, `level` e `fee` (`OreAmountRes[]`, a taxa a receber) |
| `state` | `maxVeinFeePercent` e `veinUpgrades`, com o formato de `cartUpgrades` (`veinLevel` no lugar de `cartLevel`) |

`capacity` passa a ser o tamanho de cada mina.

### Ordem de `GET /Shards/veins`
- Padrão: veio mais cheio primeiro, como hoje. No empate, **menor taxa** e depois o embaralhamento atual.
- `?sort=fee`: menor taxa primeiro e depois o veio mais cheio. Precisa ser no servidor, porque a lista corta em `MaxItems`.

### Erros novos (HTTP 400)

| Código | Mensagem |
|---|---|
| `InvalidVeinFee` = 65 | A taxa deve ficar entre 0% e o limite do jogo. |
| `VeinFeeChanged` = 66 | O dono mudou a taxa desta mina. Confira o novo valor. |
| `VeinUpgradeLocked` = 67 | A habilidade VeinCapacity ainda não permite este nível do veio. |
| `VeinMaxLevel` = 68 | O veio desta mina já está no nível máximo. |

## 5. Configuração (`Shards:Balance`)

```json
"Veins": { "Capacity": 300, "RecoveryDays": 3, "ReopenPercent": 0.5, "VacancyHours": 72, "MaxItems": 20, "AbandonedProduction": "Quartz", "MaxFeePercent": 10, "DefaultFeePercent": 5 },
"VeinUpgrades": [
  { "Level": 1, "Capacity": 400, "Cost": [ { "Ore": "Quartz", "Quantity": 100 } ] },
  { "Level": 2, "Capacity": 500, "Cost": [ { "Ore": "Quartz", "Quantity": 200 } ] },
  { "Level": 3, "Capacity": 600, "Cost": [ { "Ore": "Quartz", "Quantity": 300 } ] }
]
```

- `RecoveryDays` substitui `RecoveryPerDay`.
- Em `SkillRequirements`: `{ "Skill": "VeinCapacity", "Level": 1, "MinPlayerLevel": 12, "RequiresSkill": "MineSlots", "RequiresSkillLevel": 2 }`.
- O validador confere `MaxFeePercent` entre 0 e 100, `DefaultFeePercent` entre 0 e `MaxFeePercent`, `RecoveryDays` maior que 0 e níveis e tamanhos crescentes.

## 6. Modelo de dados e regras

Colunas novas em `MineVein`, com migration:

| Coluna | Valor inicial | Para quê |
|---|---|---|
| `Capacity` | 300 | tamanho do veio desta mina |
| `Level` | 0 | nível da ampliação |
| `FeePercent` | 5 (seção 14) | taxa escolhida pelo dono |
| `OccupantFee` | nulo | taxa fixada na ocupação |
| `FeeProgress` | 0 | fração ainda não cobrada, em centésimos |
| `FeeOres` | vazio | minério a entregar ao dono (como `Mine.StoredOres`) |

Pontos de atenção no código atual:

- **`GameRules`, região Veios:** `SecondsPerVeinPoint` e `VeinReopenAmount` usam o valor global e passam a depender da linha. Em `OpenVeins`, a conta roda no banco e precisa usar `v.Capacity`.
- **Ampliação:** grave antes o que o veio já recuperou no ritmo antigo e só depois troque o tamanho. Senão, o ritmo novo valeria para o tempo passado.
- **`ActiveMining.DigAsync`:** hoje soma o minério base e o extra em `Drops`. A taxa precisa separar os dois.
- **`DigToInventoryAsync`:** a diária usa os drops **antes** da taxa. O inventário, a coleção e `Collector` usam os drops **depois** dela, para não registrar uma carta de minério que o jogador não recebeu.
- **Coleta da taxa pelo dono:** conta nas diárias `Quartz` e `Gems`, na coleção e em `Collector`, como o resto da coleta.
- **Concorrência:** o veio tem linha própria para o visitante e o dono não disputarem o mesmo `xmin`. Na coleta, só grave em `MineVein` se houver taxa a entregar. O `ConcurrencyRetry` cobre o resto.
- **Ampliação do vagonete e troca de produção** também esvaziam o vagonete, mas **não** entregam a taxa.

## 7. Missões

| `MissionType` | Nome | Pede | Posição | Recompensa sugerida |
|---|---|---|---|---|
| `VeinTraining` = 39 | Veio Profundo | 1 ponto na skill `VeinCapacity` | depois de `FirstPotion` | 40 XP + 200 quartzos |
| `VeinUpgrade` = 40 | Mina Convidativa | ampliar o veio de uma mina | depois de `VeinTraining` e antes de `OpenDeposits` | 50 XP + 300 quartzos |

- As duas dependem só do próprio jogador, então não travam a cadeia. As três minas já foram pedidas em `ThirdMine`.
- Condições que não se desfazem: skill no nível 1 ou maior; alguma mina com `Level` maior que 0. Para a segunda, `MissionFacts` precisa das minas **com o veio carregado**.
- `VeinTraining` entra na lista de missões de skill do `PlayerSkillService`.
- Quem já passou desse ponto recebe as novas por `CreateMissingNext`, como nas poções.
- **Sem missão para definir a taxa:** ela empurraria todos a cobrar.

## 8. Checklist de mecânica nova

1. **Pontos de habilidade:** `VeinCapacity`, 3 níveis, jogador nível 12 e `MineSlots` 2. A taxa não exige skill.
2. **Missões da cadeia:** seção 7.
3. **Missão diária:** nenhuma. Ampliar acontece poucas vezes, e receber taxa depende de outros jogadores: poderia travar o baú.
4. **Economia:** a taxa só transfere minério e a ampliação gasta quartzo, então não há ciclo infinito. O XP não muda. O teto de 10% limita o uso de uma conta secundária para abastecer a principal.
5. **Front:** seção 10.

## 9. Publicação

1. Os veios, sem a taxa (`PEDIDO-BACKEND-VEIOS.md`), podem ir antes ou junto.
2. Backend deste pedido, com os campos novos.
3. Front com a taxa e a ampliação.

O front que está em produção não usa os veios, então a taxa padrão não o afeta. Um front com veios e sem taxa não entraria nas minas de 5% (`VeinFeeChanged`); ele nunca foi publicado.

## 10. Impacto no front

- **Lista de minas:** taxa em cada item (`vein-item-<publicId>-<mineNumber>-fee`) e ordenação `vein-sort-fee-btn`.
- **Mina ocupada:** taxa em `vein-card-fee`. O resumo da mineração mostra quanto foi para o dono.
- **Mina própria:** escolha da taxa (`mine-card-N-fee-select`), taxa a receber (`mine-card-N-fee-ores`) e ampliação (`mine-card-N-upgrade-vein-btn`). O botão Coletar também funciona só com taxa a receber.
- **`VeinFeeChanged`:** mostra o texto e recarrega a lista. O jogador decide de novo.
- **Textos** dos quatro erros, a skill em `skills.ts` e as missões em `mission-list.ts`.
- Campos ausentes = servidor antigo: a taxa e a ampliação ficam escondidas.

## 11. Testes sugeridos (`ShardsTests`)

**Taxa**
- 10% em 100 minerações: exatamente 10 vão para o dono, em um lote ou em 100 lotes de 1.
- Minerar 9, sair, ocupar de novo e minerar 1: o décimo minério vai para o dono.
- Com Drop duplo, o extra nunca é taxado.
- XP, `Energy`, `Quartz` e `Gems` do visitante são iguais com taxa de 0% e de 10%.
- O primeiro Rubi vai para o dono: o visitante não ganha a carta.
- O dono muda a taxa durante a ocupação: o visitante atual mantém a antiga.
- `occupy` com taxa diferente da atual: `VeinFeeChanged`, e o jogador continua na mina anterior. Sem o campo, só entra em mina de 0%.
- Taxa negativa ou acima do teto: `InvalidVeinFee`.

**Coleta**
- Vagonete vazio com taxa guardada: entrega a taxa e não conta em `Cart` nem em `FullCart`.
- Vagonete e taxa vazios: `CartEmpty`.
- O visitante minera enquanto o dono coleta: nada se perde nem duplica.

**Veio Profundo**
- Sem a skill: `VeinUpgradeLocked`. No nível 3: `VeinMaxLevel`. Sem quartzo: nada muda.
- Veio parcialmente recuperado: a ampliação preserva o que já voltou e soma a diferença.
- Veio de 600: reabre com 300 e enche em 3 dias. Veio de 300: igual a hoje.
- A lista e a leitura de uma mina dão o mesmo valor para tamanhos diferentes.

**Dados**
- A migration mantém `Remaining`, a ocupação e a recuperação em andamento.

## 12. Também atualizar

`Shards/Shards.http`, `Shards/Docs/PLANO.md`, `Shards/Docs/SIMULACAO-ECONOMIA.md`, `Shards/Tools/simulate_economy.py` e, no front, `docs/CONTRATO-FRONT.md`.

## 13. Fora desta versão

- Taxa diferente por minério ou por visitante.
- Bots.

## 14. Ajuste: taxa padrão de 5%

Aprovado pelo dono em 29/12/2026, depois do commit `1cf8dcd`, que criou as minas com 0%.

- **Configuração:** `Veins.DefaultFeePercent` = 5. `GameRules.NewVein` usa esse valor em toda mina nova.
- **Minas existentes:** uma migration nova passa `FeePercent` de todas para 5. A taxa ainda não foi publicada, então nenhum 0% foi escolhido por um jogador. Por isso, a migration precisa ir para produção **junto** com `AddVeinFeeAndLevel`, antes de os donos poderem escolher.
- **Quem já está em uma mina** não muda: `OccupantFee` fica como está, e nulo continua valendo 0.
- **`occupy` sem `feePercent`** continua valendo 0.
- **Mina abandonada:** continua sem taxa.

**Motivo:** muitos donos nunca abririam a opção. Com 5%, eles descobrem a taxa ao receber, e podem baixar para atrair visitantes ou subir até 10%.

**Testes**
- Mina nova, do jogador novo e do `unlock`, nasce com 5%.
- A migration passa as existentes para 5% sem mexer em `OccupantFee`, `Remaining` nem na recuperação.
- O dono pode voltar a 0%, e o valor permanece.
- O validador recusa um padrão acima do teto.
