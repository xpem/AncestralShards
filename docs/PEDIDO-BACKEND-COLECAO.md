# Pedido ao backend: coleção de minérios

**Situação:** desenho aprovado em 25/12/2026. Backend, front e imagens das cartas (`GUIA-ARTE-MINERIOS.md`) implementados.
**O que mudou em relação a este pedido:** o backend ganhou tabela própria, recompensa por acabamento e carta vista gravada no servidor. Onde divergir, vale a seção 16 de `CONTRATO-FRONT.md`.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Referências lidas: `ShardsMapper.cs`, `InventoryItemService.cs`, `PlayerService.cs`, `ShardsQueries.cs`, `GameBalanceOptions.cs`, `OreType.cs` e `appsettings.json`.
Arte das cartas: `GUIA-ARTE-MINERIOS.md`.

## 1. Objetivo

Um álbum com uma carta por minério. O jogador desbloqueia a carta ao obter o minério e a melhora ao lapidá-lo.
O álbum cresce sozinho: minério novo no catálogo vira carta nova, sem mudar código de regra.

## 2. Regras

| Acabamento | Estágio | Desbloqueia quando | Borda da carta |
|---|---|---|---|
| Bruto | `Raw` | o minério entra no inventário pela primeira vez | pedra fosca |
| Polido | `Polished` | a primeira gema polida é criada | dourada |
| Facetado | `Faceted` | a primeira gema facetada é criada | foil holográfico |

- **Moeda não entra.** Minério com `Kind` = `Currency` (hoje, o quartzo) não tem carta.
- **Hoje são 4 cartas** (Rubi, Safira, Esmeralda e Ametista) com 3 acabamentos: **12 conquistas**.
- **O desbloqueio é permanente.** Gastar todas as unidades não bloqueia a carta de novo.
- **O vagonete não conta.** A carta desbloqueia quando o minério chega ao inventário, na coleta.
- **Qualquer origem vale:** coleta, extração de depósito e recompensa de missão ou diária.
- **Sem recompensa** nesta versão.

## 3. Como o servidor sabe o que já foi obtido

Pela existência da linha em `InventoryItem` para (jogador, minério, estágio), **mesmo com `Quantity` 0**.
`InventoryItemService` cria a linha na primeira entrada e, ao gastar, só reduz a quantidade; nenhum service apaga linhas.

- **Não precisa de tabela nem de migration.**
- Jogadores antigos já entram com as cartas do que obtiveram.
- A lista precisa sair do inventário **completo**. `ToInventoryRes` e `ToInventoryDetailRes` filtram `Quantity > 0` e não servem de fonte.
- **Regra nova a preservar:** linhas de `InventoryItem` não podem ser apagadas ao zerar, senão a carta se perde. Vale um comentário em `InventoryItemDTO` e um teste (seção 7).

## 4. API

Nenhuma rota e nenhum código de erro novos. Dois campos novos em `GET /Shards/state`.

### `collection`
Uma entrada por minério que não é moeda, na ordem do catálogo, **inclusive os que o jogador ainda não tem**.

```json
"collection": [
  { "oreType": "Ruby", "stages": [
    { "stage": "Raw", "obtained": true },
    { "stage": "Polished", "obtained": true },
    { "stage": "Faceted", "obtained": false } ] },
  { "oreType": "Amethyst", "stages": [
    { "stage": "Raw", "obtained": false },
    { "stage": "Polished", "obtained": false },
    { "stage": "Faceted", "obtained": false } ] }
]
```
- `stages` traz os acabamentos **possíveis** do minério: sempre `Raw` e, se `Craftable`, também os estágios das receitas de `Workshop`. Assim o front calcula o total ("7/12") sem número fixo no código.
- Sempre presente, com ou sem a skill da oficina.

### `ores[].rarity`
`int?`: o `Deposit.Tier` do minério, ou `null` se ele não aparece em depósitos. É o mesmo valor de `deposits.items[].rarity`, que hoje só chega ao front quando há uma oferta daquele minério.
O front o usa para mostrar a raridade e a dica de onde encontrar.

## 5. Onde mexer

- **`Model/Res/`:** `CollectionEntryRes` (`OreType`, `Stages`) e `CollectionStageRes` (`Stage`, `Obtained`); `Collection` em `ShardsStateRes`; `Rarity` em `OreInfoRes`.
- **`ShardsMapper`:** `ToCollectionRes(inventory)`, chamado em `ToStateRes`, que já recebe o inventário completo; `Rarity = o.Deposit?.Tier` em `ToOresRes`.
- **Sem mudança** em configuração, validador, services de ação e banco.

## 6. Checklist de mecânica nova

1. **Pontos de habilidade:** não se aplica. A coleção fica aberta desde o início e só reflete o que as outras mecânicas liberam.
2. **Missões da cadeia:** nenhuma nova. `FirstGem`, `Collector`, `FirstPolish` e `FirstFacet` já cobrem os marcos, e abrir uma tela não é ação que o servidor veja.
3. **Missão diária:** não cabe. Cada carta só desbloqueia uma vez, então a diária travaria o baú de quem já completou.
4. **Economia:** sem efeito. Nada é gasto nem recebido, então não é preciso rodar a simulação.
5. **Front:** seção 8.

## 7. Testes sugeridos (`ShardsTests`)

- Jogador novo: todas as cartas não de moeda aparecem, com tudo `obtained: false`.
- O quartzo nunca aparece em `collection`, mesmo com saldo.
- Coletar rubi marca só `Raw` do rubi; minerar sem coletar não marca nada.
- Extrair ametista de um depósito marca `Raw` da ametista.
- Polir e facetar marcam os estágios respectivos.
- **Gastar tudo** (troca, poção, lapidação ou ataque) mantém `obtained: true` e a linha no banco.
- Minério com `Craftable` = `false` traz só `Raw` em `stages`.
- `rarity` é igual ao `Deposit.Tier` da configuração e `null` no quartzo.

## 8. Impacto no front (depois do backend)

### Coleção
- **Models:** `CollectionEntry`, `CollectionStage`, `ShardsState.collection?` e `OreInfo.rarity?`. Sem `collection` na resposta (servidor antigo), o seletor não aparece.
- **Lugar:** dentro da aba Progresso, com um seletor "Missões | Coleção". `data-ui`: `progress-missions-btn` e `progress-collection-btn`.
- **Componentes novos:** `collection.ts` (`collection`, `collection-progress`) e `ore-card.ts` (`ore-card-Ruby`).
- **Carta desbloqueada:** imagem, nome, elemento, raridade, ataque e defesa por estágio, vantagens de elemento e onde obter. Tudo vem de `ores`, `combat` e `productions`; nenhum número no código.
- **Borda:** a do melhor acabamento obtido, com marcadores dos três. O brilho do foil para com `prefers-reduced-motion`.
- **Carta bloqueada:** a mesma imagem em silhueta, "???" e a dica. Minas se ele estiver no foco de `productions`; depósitos, com a raridade, se tiver `rarity`.
- **Carta nova:** aviso ao comparar o `collection` antes e depois do `state`, e selo "Nova" até abrir a carta. As já vistas ficam no `localStorage`, separadas por usuário. No primeiro acesso, o que já foi obtido conta como visto, para não avisar tudo de uma vez.

### Barra de abas (independe do backend)
- Ícone maior e em destaque dourado na aba ativa; texto embaixo, sem maiúsculas, com pelo menos 10px.
- Pendências presas ao canto do ícone, com contorno escuro e limite "9+". Dourado para recompensa, ponto ou depósito pronto; só um ponto, sem número, para carta nova.
- Conferir com 4 e 5 abas em 320px e 375px de largura.

## 9. Também atualizar

`Shards/Docs/PLANO.md` (as regras) e, no front, `docs/CONTRATO-FRONT.md` (os campos novos).

## 10. Fora desta versão

- **Recompensa por carta ou por álbum completo.** Exige gravar o resgate, uma rota nova e simular a economia.
- **Carta do quartzo** e de outras moedas.
- **Cartas de poções.**
