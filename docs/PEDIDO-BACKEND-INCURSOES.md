# Pedido ao backend: incursões do golem

**Situação:** desenho fechado com o dono em 27/12/2026. O backend (etapas 1 a 3, seção 13) e as telas do front estão prontos; falta publicar, com a migration `AddIncursions`. Os números já passaram pela simulação (seção 9).

**Durações revistas em 27/12/2026:** as de 4, 8 e 16 horas citadas aqui (seções 5, 8 e 13) dão lugar às de `PEDIDO-BACKEND-DURACAO-INCURSOES.md`.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Referências lidas: `appsettings.json`, `GameRules.cs`, `GameBalanceOptionsValidator.cs`, `DepositCombat.cs`, `DepositService.cs`, `DepositTracker.cs`, `CollectionTracker.cs`, `MissionCatalog.cs`, `PLANO.md` (seções 28 e 29) e `SIMULACAO-ECONOMIA.md`.

## 1. Objetivo

**O objetivo do jogo é colecionar todos os minérios.** A incursão é um segundo caminho para as gemas que hoje só saem dos depósitos, sem depender só do sorteio semanal.

**Nesta versão não há minério novo.** Minérios exclusivos de cada função são uma etapa futura (seção 14).

O jogador abastece um golem com quartzo e gemas lapidadas, escolhe uma de 3 rotas semanais e espera. No depósito ele ataca na hora; aqui ele **prepara, envia e espera**.

Efeitos desejados: dar destino ao quartzo no fim do jogo, dar mais uso às gemas lapidadas e render para quem visita pouco.

## 2. Regras

### Rotas
- São 3 por semana, uma por dificuldade, com a mesma virada dos depósitos (`GameWeek`).
- Cada rota é uma sequência de **câmaras**. Cada câmara tem um minério, que define o chacra e o prêmio, e uma defesa. Tudo é visível antes do envio.
- **O minério de cada câmara é sorteado pela raridade** (seção 3), quando a rota é criada. O jogador vê o sorteio antes de enviar o golem.
- Cada rota pode ser feita **uma vez por semana**. Não há troca de rota nesta versão.

### Abastecer e enviar
- O jogador define a carga **na tela da rota**: quartzo, gemas de ataque e gemas de defesa, polidas ou facetadas. O golem não tem estoque permanente.
- **Capacidade:** o golem carrega um número limitado de gemas, somando ataque e defesa. Cada unidade ocupa 1 espaço, polida ou facetada. O quartzo não ocupa espaço. A skill `GolemCapacity` aumenta o limite (seção 4).
- **Sugestão:** o servidor monta uma carga com o que o jogador tem (rota `suggest`, seção 6), que ele pode ajustar.
- Tudo sai do inventário no envio. Há **um golem por vez**, e ele só fica livre depois da coleta.

### Em cada câmara
1. A câmara custa um valor fixo de quartzo e leva um tempo fixo, ambos definidos pela rota.
2. O combate é o do depósito: ataque, chacras, bônus de `GemAttack`, contra-ataque e absorção.
   **Ordem de uso, decidida em cada câmara:** no ataque, primeiro as gemas com maior multiplicador contra o chacra; na defesa, primeiro as que sofrem o menor. No empate, vale a ordem da lista. Sem isso, a gema levada para a câmara 3 seria gasta na 1.
3. O contra-ataque que a defesa não absorve custa **quartzo extra** (`QuartzPerCounterPoint`), em vez de energia de exploração.
4. **O golem só entra na câmara que consegue vencer:** ataque suficiente para zerar a defesa e quartzo para o custo mais o dano. Senão, a incursão termina ali, sem gastar nada nessa câmara.

### Fim e coleta
- Termina quando a rota é limpa (`Cleared`), falta quartzo (`OutOfFuel`), falta ataque (`OutOfAttack`) ou o jogador chama o golem (`Recalled`).
- Na coleta, o jogador recebe o prêmio das câmaras vencidas, o XP e **todas as sobras**. Nunca perde o que já ganhou.
- **Chamar de volta** encerra na hora: valem as câmaras já concluídas. Da câmara em andamento, perde-se o custo fixo de quartzo; as gemas e o quartzo do dano voltam.
- A virada da semana não interrompe a incursão, e o resultado fica guardado até a coleta. Só expiram as rotas não iniciadas.

### Cálculo
O resultado é **determinístico e calculado no envio**. O servidor grava o que cada câmara gasta e rende e quando termina; as leituras só comparam com o relógio. Não há tarefa em segundo plano, a prévia é exata, e mudar a configuração não altera uma incursão em andamento.

## 3. Sorteio dos minérios

O mesmo sorteio dos depósitos: entram os minérios com `Deposit.Tier` até o `MaxTier` da rota, com chance proporcional ao `Deposit.Weight`.

| Rota | Raridades | Chance por câmara |
|---|---|---|
| 1 | 1 | Rubi, Safira e Jaspe: 33% cada |
| 2 | 1 e 2 | Rubi, Safira e Jaspe: 22% cada; Esmeralda e Aragonita: 17% cada |
| 3 | 1 a 3 | Rubi, Safira e Jaspe: 18% cada; Esmeralda e Aragonita: 14% cada; Ametista e Ouropigmento: 9% cada |

- **A última câmara sorteia só entre os minérios da raridade máxima da rota.** Assim, limpar a rota sempre vale a pena: a rota 3 termina em Ametista ou Ouropigmento.
- Na última câmara, **sai primeiro um minério que o jogador ainda não tem na coleção**; sem nenhum faltando, vale o peso.
- Uma câmara não repete o minério da anterior, para variar os chacras. Isso muda um pouco as chances da tabela.
- Todo minério tem uma gema das minas com vantagem contra ele, então nenhum sorteio exige gema rara para vencer.
- Minério novo no catálogo com bloco `Deposit` entra sozinho no sorteio. Os depósitos continuam iguais.

## 4. Habilidades

Duas novas, cada uma com 3 níveis e 1 ponto por nível.

### `Incursions` (`SkillType` = 10): libera as rotas

| Nível | Libera | Nível do jogador | Outra skill |
|---|---|---|---|
| 1 | Rota 1 | 22 | `Deposits` 1 |
| 2 | Rota 2 | 26 | `Deposits` 2 |
| 3 | Rota 3 | 30 | `Deposits` 3 |

### `GolemCapacity` (`SkillType` = 11): gemas que o golem carrega

| Nível | Capacidade | Nível do jogador | Outra skill |
|---|---|---|---|
| 0 | 20 | | |
| 1 | 30 | 24 | `Incursions` 1 |
| 2 | 40 | 28 | `Incursions` 2 |
| 3 | 50 | 32 | `Incursions` 3 |

Só com polidas, a rota 1 cabe em 20 espaços, a rota 2 em 30 e a rota 3 em 50. Com menos espaço, o jogador completa com facetadas, que rendem 8 vezes mais por espaço, mas custam mais quartzo por ponto de ataque.

O total de pontos passa de 45 para 51. Pela simulação atual, o jogador diário está no nível 21 ou 22 no dia 30 e no 32 no dia 60: as três rotas abririam nesse intervalo.

## 5. Configuração (`Shards:Balance`)

```json
"Incursions": {
  "PrizePerDefense": 40,
  "QuartzPerCounterPoint": 20,
  "MaxStacks": 10,
  "Capacity": { "Base": 20, "PerLevel": 10, "MaxLevel": 3 },
  "Routes": [
    { "Route": 1, "MaxTier": 1, "Name": "Light",  "ChamberMinutes": 80,  "FuelPerChamber": 70,  "CounterRatio": 0.05, "XpPerChamber": 5,  "Defenses": [15, 20, 25] },
    { "Route": 2, "MaxTier": 2, "Name": "Medium", "ChamberMinutes": 120, "FuelPerChamber": 200, "CounterRatio": 0.1,  "XpPerChamber": 10, "Defenses": [20, 25, 35, 40] },
    { "Route": 3, "MaxTier": 3, "Name": "Hard",   "ChamberMinutes": 192, "FuelPerChamber": 300, "CounterRatio": 0.2,  "XpPerChamber": 15, "Defenses": [25, 35, 40, 45, 55] }
  ]
}
```

**Prêmio da câmara:** defesa × `PrizePerDefense` ÷ `Deposit.Value` do minério, como no estoque do depósito. O catálogo `Ores` não muda.

| Rota | Duração | Quartzo fixo | Defesa total | Prêmio da última câmara |
|---|---|---|---|---|
| 1 | 4 h | 210 | 60 | 500 jaspes ou safiras, ou 333 rubis |
| 2 | 8 h | 800 | 120 | 267 esmeraldas ou aragonitas |
| 3 | 16 h | 1.500 | 200 | 183 ametistas ou ouropigmentos |

O validador deve exigir:
- rotas de 1 a N, sem repetir nem pular; `Defenses` não vazio e com valores maiores que 0;
- tempo, custo e `PrizePerDefense` maiores que 0; `CounterRatio`, `QuartzPerCounterPoint` e XP não negativos;
- `MaxTier` existente em `Deposits.Tiers`, com ao menos um minério dessa raridade;
- **quartzo nunca é prêmio**;
- `Capacity.Base` de pelo menos 1; `PerLevel` e `MaxLevel` não negativos;
- `Incursions` e `GolemCapacity` no `switch` do nível máximo, em `ValidateSkillRequirements` e em `GameRules.MaxSkillLevel`.

## 6. API

Convenções iguais às dos depósitos (camelCase, enums como nome, `{ code, message }`, `ConcurrencyRetry`).

### `POST /Shards/incursions/{id}/send`
```json
{
  "quartz": 300,
  "attackers": [ { "ore": "Emerald", "stage": "Faceted", "quantity": 3 } ],
  "defenders": [ { "ore": "Sapphire", "stage": "Polished", "quantity": 2 } ],
  "preview": true
}
```
```json
{
  "preview": true, "canConfirm": true, "blocker": null,
  "chambersCleared": 3, "endReason": "Cleared", "endsAtUtc": "2026-12-27T16:00:00Z",
  "chambers": [
    { "number": 1, "cleared": true, "fuel": 70, "counterFuel": 0,
      "attackersUsed": [], "defendersUsed": [], "reward": { "oreType": "Ruby", "quantity": 200 } }
  ],
  "leftovers": { "quartz": 90, "gems": [] },
  "inventory": {}, "incursions": {}, "missions": []
}
```
Com `preview`, nada é gravado, e o que impediria o envio vem em `blocker`, como no ataque ao depósito. Se nenhuma câmara puder ser vencida, o envio é recusado (`InvalidSupplies`).

### `POST /Shards/incursions/{id}/suggest`
Sem corpo e sem gravar nada. Devolve `{ "quartz", "attackers", "defenders" }`, no formato do `send`; listas vazias se não der para vencer nem a primeira câmara.

A sugestão respeita o inventário e a capacidade, e busca, nesta ordem:
1. vencer o maior número de câmaras;
2. gastar menos (custo de lapidação das gemas mais o quartzo), usando defesa só quando sai mais barata que o quartzo extra;
3. no empate, usar gemas das minas e poupar as raras.

Não precisa ser a melhor carga possível: uma heurística serve, desde que o resultado seja sempre aceito pelo `send`.

### `POST /Shards/incursions/{id}/recall`
Sem corpo. Encerra a incursão agora. Devolve `incursions`. A coleta é feita em seguida, pela rota abaixo.

### `POST /Shards/incursions/{id}/collect`
Sem corpo. Entrega prêmios, XP e sobras e libera o golem.
Devolve `rewards`, `leftovers`, `xpGained`, `levelUp`, `endReason`, `player`, `inventory`, `incursions`, `collection` e `missions`.

### Campo `incursions` em `GET /Shards/state`
`null` sem a skill, como em `deposits`. Com a skill no nível 1, traz as 3 rotas, inclusive as travadas.

```json
"incursions": {
  "resetsAtUtc": "2027-01-02T03:00:00Z",
  "quartzPerCounterPoint": 20,
  "capacity": 20,
  "activeId": 12,
  "items": [
    {
      "id": 12, "route": 1, "name": "Light", "status": "Running",
      "skillAllows": true, "canSend": false,
      "chamberMinutes": 80, "fuelPerChamber": 70, "counterRatio": 0.05,
      "sentAtUtc": "2026-12-27T12:00:00Z", "endsAtUtc": "2026-12-27T16:00:00Z", "endReason": null,
      "chambers": [
        { "number": 1, "oreType": "Ruby", "element": "Root", "defense": 15, "reward": 200,
          "cleared": true, "endsAtUtc": "2026-12-27T13:20:00Z" }
      ]
    }
  ]
}
```
- `status`: `Available`, `Running`, `Finished` (a coletar), `Collected` ou `Expired`. `Running` → `Finished` é calculado pelo relógio.
- `capacity`: gemas que o golem carrega agora, já com a skill.
- `endReason` só aparece em `Finished` e `Collected`.
- Uma incursão de semana anterior continua em `items` até a coleta.

### Campo `ores[].incursionRoute`
`int?`: a primeira rota em que o minério pode sair, ou `null`. A carta usa isso para dizer que ele também sai em incursões.

### Erros novos (HTTP 400)

| Código | Quando | Mensagem sugerida |
|---|---|---|
| `IncursionNotFound` = 48 | id inexistente ou de outro jogador | "Incursão não encontrada." |
| `IncursionExpired` = 49 | rota não iniciada de semana passada | "Esta rota já expirou." |
| `IncursionLocked` = 50 | skill abaixo do nível da rota | "Libere esta rota com a habilidade Incursões." |
| `IncursionAlreadyDone` = 51 | rota já enviada nesta semana | "Você já fez esta rota nesta semana." |
| `GolemBusy` = 52 | golem em outra rota ou à espera da coleta | "O golem está ocupado." |
| `InvalidSupplies` = 53 | quantidades inválidas, pilhas demais ou nenhuma câmara vencida | "O golem não vence nem a primeira câmara com isso." |
| `IncursionNotRunning` = 54 | chamar de volta quem não está em rota | "O golem não está em incursão." |
| `IncursionNotFinished` = 55 | coletar antes do fim | "O golem ainda não voltou." |
| `GolemOverloaded` = 56 | mais gemas do que a capacidade | "O golem não aguenta tantas gemas." |

Reaproveitar `NotEnoughResources`, `InvalidGem` e `InvalidStage`.

## 7. Modelo de dados e services

- **`Incursion`:** `Id`, `PlayerId`, `WeekStart`, `Route`, `SentAtUtc?`, `EndsAtUtc?`, `EndReason?`, `CollectedAtUtc?`, `ChambersCleared`, `CreatedAt`, `Version`. Índice único em (`PlayerId`, `WeekStart`, `Route`).
- **`IncursionChamber`:** número, minério, defesa, prêmio e, depois do envio, os gastos previstos e a hora do fim.
- **Suprimentos enviados:** guardar o que foi levado e o que cada câmara gasta, para calcular as sobras também em `recall`.
- **`ChambersCleared` nunca é apagado:** no futuro, pode virar XP do golem para quem já jogou.
- Exclusão em cascata pelo jogador, da qual `ShardsDataRepo.DeleteAllAsync` depende.
- **Migration** `AddIncursions`. O dono aplica no banco.
- **Sorteio** determinístico, com semente inteira, como em `DepositTracker`. Reaproveitar `rules.DepositOres(maxTier)`, que já filtra pela raridade.
- **Combate:** extrair de `DepositCombat` a parte comum (dano e absorção), que hoje recebe um `DepositDTO`. Não duplicar a regra.
- **Um golem por vez** precisa resistir a dois envios simultâneos: atualizar o `Player`, que tem controle de versão, na mesma transação.
- **Coleção:** a coleta chama `CollectionTracker.RecordRawAsync` com os prêmios. As sobras não contam, nem para missões e diárias de quartzo e gemas.

## 8. Checklist de mecânica nova

1. **Pontos de habilidade:** skills `Incursions` e `GolemCapacity`, seção 4.
2. **Missões da cadeia:** quatro, entre `MaxExploreTraining` e `AncestralBrew`. Ficam antes do Elixir porque ele depende da sorte de encontrar ametista.

| `MissionType` | Nome | Pede | Recompensa sugerida | Condição que não se desfaz |
|---|---|---|---|---|
| `IncursionTraining` = 35 | Despertar do Golem | 1 ponto em Incursões | 50 XP + 300 quartzos | skill no nível 1 ou maior |
| `FirstIncursion` = 36 | Primeira Incursão | enviar o golem | 60 XP + 500 quartzos | existe incursão com `SentAtUtc` |
| `RouteCleared` = 37 | Rota Limpa | coletar uma rota limpa | 120 XP + 1.000 quartzos | existe incursão `Cleared` e coletada |
| `GolemCapacityTraining` = 38 | Ombros de Pedra | 1 ponto em Carga do golem | 50 XP + 500 quartzos | skill no nível 1 ou maior |

   Quem está em `AncestralBrew` ou depois recebe as novas por `CreateMissingNext`, sem travar a missão atual. `IncursionTraining` e `GolemCapacityTraining` entram na lista de missões de skill do `PlayerSkillService`.
3. **Missão diária:** nenhuma. São 3 rotas por semana e uma pode levar 16 horas; a diária poderia não ser cumprível no dia e travar o baú.
4. **Economia:** seção 9.
5. **Front:** seção 11.

## 9. Economia e simulação

- **Entra:** gemas brutas (comuns e raras) e até 130 XP por semana (15 + 40 + 75). **Sai:** quartzo e gemas lapidadas.
- **Sem ciclo infinito:** incursão nunca paga quartzo, e cada rota só rende uma vez por semana.
- **Custo de limpar a rota**, com a capacidade do nível em que ela abre ou maior: rota 1, 661 quartzos; rota 2, de 1.550 a 2.170; rota 3, de 3.030 a 5.150. Inclui lapidação, contra-ataque e custo fixo.
- **Coleção:** nenhuma carta nova, mas as 4 raras ficam mais fáceis. Hoje a chance de vir ao menos uma ametista por semana nos depósitos é de 25%.
- **Poções:** a última câmara da rota 3 pode render 183 ametistas, o bastante para 9 Elixires (20 cada).

Resultado da simulação (`Shards/Tools/simulate_incursions.py`; tabelas completas em `SIMULACAO-ECONOMIA.md`, seção "Incursões do golem"):

| Perfil | 1ª vez nas rotas 1, 2 e 3 (dia) | Gasto por semana / renda | 7 minérios facetados, sem → com incursões (dia) |
|---|---|---|---|
| 4x por dia | 10, 14 e 21 | 5.231 / 12.499 | 38 → 25 |
| Diário | 34, 52 e 90 | 3.864 / 9.472 | 58 → 65 (90% até: 93 → 85) |
| A cada 2 dias | 59, 109 e não alcança em 180 | 1.547 / 3.974 | 109 → 115 |

- **Para o diário, a incursão não acelera a coleção:** ele divide o quartzo entre rotas e cartas. Ela ajuda quem tem azar nos depósitos.
- **XP:** no máximo 2 níveis a mais em 180 dias.
- Repetir a simulação se a configuração mudar. Se a rota 3 ficar cara no teste, reduzir `FuelPerChamber` antes de `Defenses`.

## 10. Testes sugeridos (`ShardsTests`)

- A prévia é igual ao resultado da coleta, e não grava nada.
- O golem para antes da câmara que não vence e não gasta nada nela; tudo o que sobrou volta.
- Cada `endReason`, inclusive quando o contra-ataque é que esgota o quartzo.
- `recall` no meio de uma câmara: valem as concluídas, e só se perde o custo fixo da atual.
- `recall` depois do fim é recusado e não reduz o prêmio.
- Dois envios simultâneos: só um passa. Duas coletas simultâneas: paga uma vez.
- Incursão que atravessa a virada da semana continua e pode ser coletada depois.
- Mudar a configuração durante a incursão não altera o resultado.
- **Sobre o `appsettings.json` real:** nenhuma câmara dá quartzo nem minério acima do `MaxTier` da rota, a última sempre é da raridade máxima, e toda câmara tem uma gema das minas com vantagem.
- Na última câmara, sai primeiro o minério que falta na coleção.
- O sorteio é o mesmo em duas leituras simultâneas e não muda depois de criado.
- A coleta libera a carta bruta dos minérios das câmaras vencidas, e só delas.
- Ataque e defesa somam na capacidade; passar dela dá `GolemOverloaded`; o quartzo não conta. A skill aumenta o limite.
- Em cada câmara, sai primeiro a gema com vantagem, qualquer que seja a ordem da lista.
- A sugestão é sempre aceita pelo `send`, respeita inventário e capacidade, e vence a rota quando há gemas das minas de sobra e espaço para isso.
- As quatro missões nascem concluídas para quem já fez a ação.

## 11. Impacto no front (depois do backend)

- **Aba própria "Incursões"** (`tab-incursions`), que só aparece com a skill no nível 1 (`state.incursions` não nulo), como a de Depósitos. Será a sexta: conferir em 320px e 375px, e encurtar os rótulos se não couberem.
- **Componentes:** `incursions-panel.ts`, `incursion-card.ts` (`incursion-card-1`, `incursion-card-1-send-btn`, `-recall-btn`, `-collect-btn`) e `incursion-supply.ts` (quartzo, gemas, espaços usados, botão `incursion-suggest-btn` e prévia), reaproveitando a escolha de gemas do `attack-panel.ts`.
- **Em andamento:** câmaras em sequência, com contador pelo relógio corrigido (`serverTimeUtc`). Ao zerar, refazer o `state`. Selo na aba quando houver coleta.
- **Confirmação** ao chamar de volta, dizendo o que se perde e que a rota não volta nesta semana.
- **Coleção (`ore-card.ts`):** acrescentar à origem "em incursões, a partir da rota N", por `incursionRoute`.
- **Models, textos e listas:** `Incursions` e `GolemCapacity` em `SkillType`, `skills.ts` e `SKILL_LABEL`; os erros; as missões em `mission-list.ts` (`SKILL_POINT_MISSIONS` e `GATED_SKILL`).
- **Arte:** golem e ícone de incursão, pelo `GUIA-ARTE-ICONES.md`.

## 12. Também atualizar

`Shards/Shards.http`, `Shards/Docs/PLANO.md`, `Shards/Docs/SIMULACAO-ECONOMIA.md` e, no front, `docs/CONTRATO-FRONT.md`.

## 13. Ordem de entrega

1. **Preparar:** skills, rotas da semana, `suggest` e prévia do `send`. No front, a aba e a tela de carga.
2. **Enviar:** envio real, golem em andamento, `recall` e `collect`.
3. **Completar:** missões, selo na aba e arte do golem.

As etapas 1 e 2 são publicadas juntas: só com a 1, o jogador gastaria pontos sem poder enviar o golem.

**Ponto a observar no teste:** as 4 horas da rota 1 podem ser muito para a primeira incursão. Se forem, usar `ChamberMinutes` 40 (2 horas no total), sem mudar custo nem prêmio.

## 14. Fora desta versão

- **Minérios exclusivos de cada função** (alguns só de depósitos, outros só de incursões). Fica para depois desta primeira parte. Falta minério para o chacra laríngeo, o que o torna um bom primeiro candidato. **Feito em 27/12/2026:** turquesa (Voz), ágata e citrino, um por rota (`PLANO.md`, seção 35).
- **XP, níveis e habilidades próprias do golem.** Segunda versão, usando o histórico de `ChambersCleared`.
- Vários golens e eventos aleatórios.
- Troca de rota paga.
- Recompensa por completar a coleção inteira. Combina com o objetivo do jogo, mas é um pedido à parte.
