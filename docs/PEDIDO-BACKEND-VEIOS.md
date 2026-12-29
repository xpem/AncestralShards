# Pedido ao backend: veios (a "sexta mina")

**Situação:** aprovado pelo dono em 29/12/2026, já com a mina abandonada. Backend pronto no branch `claude/shards-veios-4d7fec` (commit `4befd16`, sem push) e tela do front implementada, ambos fora de produção.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Referências lidas: `MineService.cs`, `GolemWorldService.cs`, `PlayerService.cs`, `DailyTracker.cs`, `ConcurrencyRetry.cs`, `MissionCatalog.cs`, `DailyMissionCatalog.cs`, `ShardsErrorCode.cs`, `ShardsDbctx.cs`, `PlayerDTO.cs`, `MineDTO.cs`, `ShardsController.cs` e `simulate_economy.py`.

## 1. Objetivo

Hoje o jogador gasta a energia sempre na mesma mina. Com os veios:

- **As próprias minas** produzem só pelo vagonete. O jogador continua escolhendo o minério de cada uma.
- **A energia** é gasta no **veio** de uma mina de **outro jogador**. Quando o veio acaba, ele procura outro.

O objetivo é dar onde gastar energia. **Não é** uma caça a minério raro: o veio tem o mesmo tamanho em todas as minas, e o XP por minério continua como está.

O golem não participa desta mecânica.

### O que vem depois
Têm pedido próprio e **não** fazem parte deste:

- **Taxa de exploração**, definida pelo dono da mina (seção 12). Por causa dela, este pedido não tem comissão para o dono.
- **Jogadores bot**, adiados até as mecânicas principais estarem prontas (seção 11). Enquanto não existem, a **mina abandonada** garante onde gastar energia.

## 2. Regras

### O veio
- Toda mina tem um veio de 300 minerações, que nasce cheio.
- Só a mineração com energia o gasta. O vagonete do dono não muda.
- **Recupera 100 por dia, e só com a mina desocupada.**
- O minério do veio é a produção da mina, com a mesma tabela de sorteio (`Productions`).

### Ocupação
- **Um minerador por mina e uma mina por jogador.** Quem chega primeiro ocupa.
- Ninguém ocupa a própria mina, e ninguém expulsa ninguém.
- Só pode ser ocupada a mina livre com **pelo menos metade** do veio.
- A vaga termina quando:
  - o veio acaba;
  - o minerador sai ou ocupa outra mina;
  - passam **72 h** sem minerar nela (contadas da ocupação, se ele ainda não minerou).
- **O minério fica fixado na ocupação.** Se o dono trocar a produção, a mudança vale para o próximo visitante, e o vagonete dele muda na hora, como hoje.
- Não há exigência de nível nem de skill: é o único lugar para gastar energia normal, desde o primeiro minuto.

### Mineração no veio
- Mesmas regras de hoje para energia, sorteio, drop em dobro e XP.
- **O minério vai direto para o inventário**, sem passar pelo vagonete.
- Cada mineração gasta 1 do veio. O minério extra do drop em dobro não gasta.
- Se `times` passar do que resta, minera só o que resta e **cobra só a energia usada**.

### Mina abandonada
É a reserva para quando faltam minas. Pertence ao jogo, não a um jogador.

- **Só abre quando o jogador não ocupa nenhuma mina e não há nenhuma que ele possa ocupar** (de outro jogador, livre e com pelo menos metade do veio). A conta é por jogador e ignora o filtro de minério da lista.
- Produz quartzo, com as regras normais de energia, sorteio, drop em dobro, XP, missões e coleção.
- Não tem veio, vaga nem prazo. Todos podem usá-la ao mesmo tempo.
- Assim que surge uma mina que o jogador possa ocupar, ela fecha para ele.

### O fim da mineração com energia nas próprias minas
- `POST /Shards/mines/{mineNumber}/mine` deixa de existir (seção 9 trata da ordem).
- O minério que já está em `Mine.StoredOres` continua no vagonete e sai na próxima coleta. Nada se perde.

## 3. API

Convenções de sempre: camelCase, enums como nome, erros em `{ code, message }`.

### `GET /Shards/veins?oreType=Ruby`
Só leitura, com `AsNoTracking`. `oreType` é opcional e filtra as minas disponíveis pela produção.

```json
{
  "serverTimeUtc": "2026-12-29T18:00:00Z",
  "current": {
    "owner": { "publicId": "4f2a9c1e-…", "name": "Toca do Rubi", "level": 27, "isBot": false },
    "mineNumber": 2, "oreType": "Ruby",
    "remaining": 180, "capacity": 300,
    "occupiedAtUtc": "2026-12-28T18:00:00Z",
    "expiresAtUtc": "2027-01-01T12:00:00Z"
  },
  "available": [
    {
      "owner": { "publicId": "b81d03f7-…", "name": "Mineiro B81D", "level": 9, "isBot": false },
      "mineNumber": 1, "oreType": "Quartz",
      "remaining": 300, "capacity": 300
    }
  ],
  "abandonedMine": null
}
```

- `current`: `null` se o jogador não ocupa nenhuma mina.
- `available`: até 20, do veio mais cheio para o mais vazio. O empate é desfeito por uma ordem que varia por jogador e dia; se todos vissem as mesmas 20, disputariam sempre as mesmas.
- `abandonedMine`: `{ "oreType": "Quartz" }` quando está aberta para o jogador; senão, `null`. Com o filtro `oreType`, `available` pode vir vazio e `abandonedMine` continuar `null`, porque há minas de outros minérios.
- `owner` reaproveita `WorldPlayerRes`.
- **O nome da mina não vai na resposta.** Ele não passa pelo filtro de termos bloqueados porque só o dono o vê. O front mostra "Mina 2 de Toca do Rubi".
- Nunca enviar `UserId`, `Player.Id`, `Mine.Id`, e-mail ou nome da conta.

### `POST /Shards/veins/occupy`
Corpo (`OccupyVeinReq`): `{ "ownerId": "b81d03f7-…", "mineNumber": 1 }`, em que `ownerId` é o `publicId` do dono.
Resposta 200: `{ "current": VeinRes }`, no formato de `current` acima.

- Quem já ocupa outra mina sai dela na mesma transação. Se a nova ocupação falhar, continua na antiga.
- Ocupar a mina em que já está devolve o estado atual, sem erro e sem renovar o prazo.

### `POST /Shards/veins/mine`
Corpo opcional (`MineReq`): `{ "times": 10 }`, de 1 a 100.
Resposta 200 (`MineVeinRes`): `drops`, `doubleDrops`, `xpGained`, `levelUp`, `player`, `missions` e `dailyMissions`, como em `MineRes`, mais:

| Campo | Tipo | Conteúdo |
|---|---|---|
| `mined` | `int` | minerações feitas; pode ser menor que `times` |
| `depleted` | `bool` | o veio acabou e a vaga foi liberada |
| `current` | `VeinRes \| null` | estado da ocupação; `null` se `depleted` |
| `inventory` | `OreAmount[]` | inventário completo, como em `CollectCartRes` |

### `POST /Shards/veins/abandoned/mine`
Corpo opcional (`MineReq`), como acima. Resposta 200: o mesmo `MineVeinRes`, com `mined` igual a `times`, `depleted: false` e `current: null`.

- A rota é separada de propósito. Se `veins/mine` caísse sozinha na mina abandonada, quem perdesse a vaga gastaria energia em quartzo sem perceber.
- Confira a condição de abertura a cada chamada. Fechada: `AbandonedMineClosed`, sem gastar energia.

### `POST /Shards/veins/leave`
Sem corpo. Resposta 204. Sem ocupação, também responde 204.

### `GET /Shards/state`
- Novo bloco `currentVein`: `VeinRes | null`. A tela abre sem uma segunda consulta.
- Cada mina ganha `vein`: `{ "remaining": 120, "capacity": 300, "occupant": WorldPlayerRes | null }`. Assim o dono vê quem está trabalhando na mina dele.
- `MineStateRes` também volta em `collect-cart`, `production`, `rename`, `upgrade-cart` e `unlock`: preencha `vein` em todas.

### Erros novos (HTTP 400)
| Código | Quando | Mensagem sugerida |
|---|---|---|
| `VeinNotFound` = 59 | dono ou mina não existe | "Mina não encontrada." |
| `VeinOccupied` = 60 | outro minerador está nela | "Outro minerador chegou primeiro." |
| `VeinRecovering` = 61 | menos da metade do veio | "O veio ainda está se recuperando." |
| `OwnVein` = 62 | a mina é do próprio jogador | "Você não pode minerar o veio da sua própria mina." |
| `NoVein` = 63 | `veins/mine` sem ocupação ativa, inclusive vaga expirada | "Escolha uma mina para minerar." |
| `AbandonedMineClosed` = 64 | o jogador já ocupa uma mina ou há uma que ele pode ocupar | "A mina abandonada está fechada: há outra mina para você minerar." |

Já existentes: `InvalidTimes`, `NotEnoughEnergy` e `ConcurrencyConflict`.

## 4. Configuração (`Shards:Balance`)

```json
"Veins": { "Capacity": 300, "RecoveryPerDay": 100, "ReopenPercent": 0.5, "VacancyHours": 72, "MaxItems": 20, "AbandonedProduction": "Quartz" }
```
O validador exige os números maiores que 0, `ReopenPercent` até 1 e `AbandonedProduction` existente em `Productions`.

## 5. Modelo de dados

Tabela nova `MineVein`, uma linha por mina. Fica fora de `Mine` de propósito: na mesma linha, a mineração do visitante e a coleta do dono disputariam o `xmin` e gerariam conflitos à toa.

| Coluna | Tipo | Conteúdo |
|---|---|---|
| `MineId` | `int`, único | FK de `Mine`, exclusão em cascata |
| `Remaining` | `int` | o que resta, na data de `UpdatedAtUtc` |
| `UpdatedAtUtc` | `DateTime` | início da contagem da recuperação |
| `OccupantId` | `int?`, **índice único** | FK de `Player`, `SetNull` na exclusão |
| `OccupantOre` | `OreType?` | minério fixado na ocupação |
| `OccupiedAtUtc` | `DateTime?` | |
| `LastMinedAtUtc` | `DateTime?` | nulo se ainda não minerou |
| `xmin` | | `ConfigureVersion`, como nas outras |

- O índice único em `OccupantId` garante uma mina por jogador; vários nulos são permitidos.
- A mina abandonada não tem linha em tabela nenhuma: é só configuração.
- **Migration** `AddMineVeins`: cria a tabela e uma linha cheia para cada mina existente. O dono aplica no banco antes de publicar.
- A linha também nasce com a Mina 1 do jogador novo e em `mines/unlock`.
- **Exclusão de dados:** ao apagar um jogador, os veios das minas dele somem em cascata, e a vaga que ele ocupava é liberada. Nada a acrescentar em `DeleteAllAsync`.

### Cuidados
- **Recuperação e expiração são calculadas na leitura**, sem tarefa em segundo plano. Preserve o resto parcial do relógio, como na energia.
- **A vaga expirada vale como livre** em toda leitura, mesmo com `OccupantId` preenchido. A recuperação dela conta a partir do **momento em que expirou**, não da última mineração.
- **Ao desocupar com exclusão em cascata** (`SetNull`), sobram `OccupantOre` e as datas. Trate `OccupantId` nulo como livre; a recuperação conta de `UpdatedAtUtc`, que é atualizado a cada mineração.
- **Dois jogadores na mesma vaga:** o `xmin` barra o segundo. `ConcurrencyRetry` repete, encontra a mina ocupada e devolve `VeinOccupied`. A conferência precisa ficar **dentro** da ação repetida.
- **Trocar de mina** atualiza duas linhas com o mesmo `OccupantId`. A antiga precisa ser liberada antes, senão viola o índice único. Se a ordem do EF não garantir isso, use dois `SaveChanges` na mesma transação. Vale também para a vaga antiga já expirada, que ainda guarda o `OccupantId`.
- Filtre, ordene e limite no banco. Metade do veio e expiração são contas simples sobre as colunas.

## 6. Missões

Nenhuma missão nova. Mudam os textos:

| Missão | Texto novo |
|---|---|
| `FirstPickaxe` | "Escolha uma mina livre e gaste 10 pontos de energia minerando." |
| `Energy` (diária) | sem mudança |

O que contar em `veins/mine` e em `veins/abandoned/mine`:
- `FirstPickaxe` e a diária `Energy`: a energia gasta, como hoje.
- Diárias `Quartz` e `Gems`, missão `Collector` e cartas da coleção: **na hora da mineração**, porque o minério já entra no inventário. Hoje isso só acontece na coleta do vagonete.

`FullCart` ("Vagonete Cheio") fica mais lenta: sem mineração ativa, um vagonete de 100 leva cerca de 5 h para encher, e um de 150, cerca de 7,5 h. Ela continua possível para todos.

## 7. Checklist de mecânica nova

1. **Pontos de habilidade:** nenhuma skill nova. Exigir uma deixaria o iniciante sem onde gastar energia. `DoubleDrop` e `MaxEnergy` passam a valer no veio.
2. **Missões da cadeia:** `FirstPickaxe` já é a primeira e cobre o primeiro uso.
3. **Missão diária:** `Energy` já cobre, e a mina abandonada garante que sempre dá para cumpri-la.
4. **Economia:** seção 8.
5. **Front:** seção 10. `skills.ts` e `deposit-info.ts` não mudam.

## 8. Economia

Os recursos continuam os mesmos: energia vira minério e XP. Não há ciclo infinito, e o dono não recebe nada nesta versão.

Simulação de 60 dias com jogadores de 4 visitas por dia (20%), 1 por dia (50%) e 1 a cada 2 dias (30%), todos começando juntos, dois terços preferindo gema. Usa as regras e os valores da seção 4.

**Trocas de mina:** cerca de 2 por dia para quem entra 4 vezes ao dia, 4 a 5 por semana para o diário e 2 por semana para quem entra a cada 2 dias.

**Oferta:** com 30 jogadores, sobram em média 2,6 minas prontas por jogador.

Energia que vai para a mina abandonada:

| Jogadores ativos | 1ª semana | Depois |
|---|---|---|
| 1 | 100% | 100% |
| 2 | 10% | 3% |
| 3 | 2% | 0% |
| 5 ou mais | quase 0% | 0% |

Quem está sozinho no servidor só minera quartzo e sobe de nível no ritmo da coluna "Prefere quartzo", abaixo.

**Nível no dia 30** (hoje → com veios, com 30 jogadores):

| Visitas | Prefere quartzo | Prefere gema |
|---|---|---|
| 4 por dia | 39 → 39 | 65 → 62 |
| 1 por dia | 21 → 22 | 37 → 35 |
| 1 a cada 2 dias | 13 → 14 | 23 → 23 |

A maior diferença é no começo de quem joga muito e prefere gema (nível 18 → 14 no dia 3), porque há poucas minas de gema abertas.

**O que não foi simulado:** missões, diárias, depósitos e taxa. A preferência por gema é uma suposição. Os números vieram de um script da sessão do front; antes de fixar os valores, a sessão do backend deve levar os veios para `simulate_economy.py`.

**Por que estas regras:**
- **72 h, e não 48 h:** com 48 h, quem entra a cada 2 dias perde a vaga justo ao voltar.
- **Metade do veio para reabrir:** sem isso, o jogador cai em veios quase vazios e troca de mina cerca de três vezes mais.

## 9. Publicação

1. Backend com as rotas novas, **mantendo** `mines/{mineNumber}/mine`.
2. Front usando os veios.
3. Backend removendo a rota antiga, `MineRes` e o erro `CartFull`, que só ela usa (não reaproveite o número 37).

A coluna `StoredOres` só pode ser removida depois que todas as minas a tiverem vazia.

Não há mínimo de jogadores para publicar: a mina abandonada cobre a falta de minas.

## 10. Impacto no front

- **Aba Minas:** um cartão do veio atual no topo (`vein-card`), com dono, minério, quanto resta, prazo da vaga e os botões `vein-mine-x10-btn` e `vein-leave-btn`. Sem ocupação, um convite com `vein-choose-btn`.
- **Lista de minas disponíveis:** `vein-list`, com itens `vein-item-<publicId>-<mineNumber>`, botão `-occupy-btn` e filtro por minério `vein-filter-<oreType>`.
- **Mina abandonada:** quando `abandonedMine` vem preenchido, a lista dá lugar ao cartão `abandoned-mine-card`, com o botão `abandoned-mine-x10-btn` e o aviso de que não há minas livres agora. Em `AbandonedMineClosed`, a lista recarrega.
- **Cartão da própria mina:** sai o botão `mine-card-N-mine-x10-btn` e entra uma linha com o veio e quem está nela.
- **Store:** a fila de cliques passa a ter um só destino por vez: o veio ocupado ou a mina abandonada. Com `depleted`, a energia que sobrou na fila volta ao jogador, e a lista abre.
- **Conflito:** em `VeinOccupied` ou `VeinRecovering`, mostra o texto e recarrega a lista.
- **Textos** dos seis erros novos.

## 11. Bots (adiados)

O dono adiou os bots em 29/12/2026: cada mecânica nova exigiria mexer neles. Nada a criar agora.

Quando vierem, serão jogadores comuns com `IsBot` e minas, sujeitos às mesmas regras. As minas deles entram na lista sem caminho especial, e a mina abandonada deixa de abrir sozinha. Pela simulação, 3 bots com 13 minas já bastariam, mesmo sem minerar.

## 12. Preparação para a taxa de exploração

Nada a criar agora: nem coluna, nem campo na resposta. O desenho já deixa espaço:

- **As condições são fixadas na ocupação.** A taxa deve seguir `OccupantOre`: se o dono mudar o valor, vale para o próximo visitante. Assim ninguém é surpreendido depois de escolher.
- **A mina tem linha própria de veio**, onde a taxa pode ser guardada.
- **`VeinRes` pode ganhar o campo** sem mudar os existentes.

Decisões para aquele pedido:
- **Sobre o que incide:** parte do minério extraído, provavelmente. O XP fica com quem minerou.
- **Teto:** sem ele, uma conta secundária poderia minerar com taxa de 100% só para abastecer a principal.
- **Mina abandonada:** não cobra taxa, mas só abre quando não há minas livres, então não concorre com as dos jogadores.
- **Ordem da lista:** hoje é só pelo veio; com a taxa, o jogador vai querer ordenar por ela.

## 13. Testes sugeridos (`ShardsTests`)

**Ocupação**
- Dois jogadores ocupam a mesma mina ao mesmo tempo: um consegue, o outro recebe `VeinOccupied`.
- Trocar de mina libera a antiga. Se a nova estiver ocupada, continua na antiga.
- Própria mina: `OwnVein`. Abaixo da metade: `VeinRecovering`; exatamente na metade, passa.
- Com 72 h sem minerar, a vaga aparece livre, outro pode ocupar, e o antigo recebe `NoVein`. Ele consegue ocupar outra mina.
- O dono troca a produção: o visitante atual continua no minério antigo, e o próximo recebe o novo.

**Mineração**
- `times` maior que o resto minera e cobra só o resto, libera a vaga e devolve `depleted`.
- O minério entra no inventário, conta em `Quartz`, `Gems` e `Collector`, e registra a carta.
- O drop em dobro não gasta o veio a mais.
- O vagonete do dono não muda.

**Mina abandonada**
- Sozinho no servidor: aberta. Rende quartzo e conta em `FirstPickaxe`, `Energy` e `Quartz`.
- Com uma mina que ele pode ocupar: `AbandonedMineClosed`, sem gastar energia. Ocupando uma mina: também.
- Só com minas ocupadas, abaixo da metade ou do próprio jogador: aberta.
- Filtro sem resultado, com minas livres de outro minério: `abandonedMine` nulo.
- Dois jogadores mineram nela ao mesmo tempo sem conflito.

**Recuperação**
- Parada durante a ocupação; 100 por dia depois; nunca passa de 300.
- Na vaga expirada, conta a partir da expiração.
- Consultas repetidas não perdem o resto parcial.

**Lista**
- Não traz as próprias minas, as ocupadas nem as abaixo da metade.
- Respeita `oreType` e `MaxItems`. Não expõe ids internos nem o nome da mina.
- A leitura não grava nada.

**Dados**
- A migration cria um veio cheio por mina. Jogador novo e `unlock` também criam.
- Apagar o dono libera o visitante; apagar o visitante libera a mina.
- Minério antigo em `StoredOres` sai inteiro na coleta.

## 14. Também atualizar

`Shards/Shards.http`, `Shards/Docs/PLANO.md`, `Shards/Docs/SIMULACAO-ECONOMIA.md` e, no front, `docs/CONTRATO-FRONT.md`.
