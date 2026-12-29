# Pedido ao backend: golens pelo mundo

**Situação:** backend e front prontos em 28/12/2026. Falta publicar, com a migration `AddPlayerPublicIdentity` aplicada antes. A lista de termos bloqueados (`Shards:Nickname:BlockedTerms`) está vazia.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Referências lidas: `IncursionService.cs`, `IncursionTracker.cs`, `ShardsQueries.cs`, `GameRules.cs`, `ShardsDbctx.cs`, `PlayerService.cs`, `PlayerDTO.cs`, `ShardsErrorCode.cs` e `ShardsController.cs`.

## 1. Objetivo

Mostrar ao jogador o que os golens dos outros estão fazendo: quem está em incursão agora e quem voltou há pouco.

É a primeira peça de uma direção maior: **o golem será o meio de interação entre os jogadores**. A mecânica dessa interação ainda não está definida e não faz parte deste pedido. Por isso, só três escolhas olham para o futuro:

- a rota é do golem, não da incursão, e cada item diz a atividade (`activity`);
- cada jogador ganha um código público (`publicId`);
- o jogador pode ser marcado como bot (`isBot`).

## 2. Regras

### Identidade pública
- O jogo ainda não tem nome de jogador. O nome e o e-mail da conta **nunca** aparecem para outros.
- **Nome automático:** "Mineiro " mais os 4 primeiros caracteres do `publicId`, em maiúsculas (ex.: "Mineiro 4F2A"). É montado na leitura, não é gravado e pode se repetir.
- **Apelido:** o jogador pode trocar o nome automático, de graça e quantas vezes quiser.
  - De 3 a 20 caracteres, contados depois de remover os espaços das pontas e juntar os repetidos, como no nome da mina.
  - Só letras (com acento), números, espaço, hífen e apóstrofo.
  - Único, sem diferenciar maiúsculas de minúsculas.
  - Não pode começar com a palavra "Mineiro", para não imitar o nome automático.
  - Não pode conter termos de uma lista de bloqueio na configuração. O nome da mina dispensou esse filtro porque só o dono o vê; aqui outros veem.
  - `null`, vazio ou só espaços: apaga o apelido e volta ao nome automático.

### Quem aparece
- **Em rota:** incursões em andamento (`Running`), da mais recente para a mais antiga pelo envio.
- **Voltaram há pouco:** as que terminaram nas últimas 48 h, coletadas ou não, da mais recente para a mais antiga pelo fim. Fica de fora a que foi chamada de volta sem vencer nenhuma câmara.
- **Cada golem aparece uma vez só:** se está em rota, não aparece entre os que voltaram; se voltou mais de uma vez, vale a última.
- O golem do próprio jogador não vem na lista, porque já está no topo da aba.
- Até 20 itens em cada grupo.
- Só vê a lista quem tem a skill `Incursions` no nível 1, a mesma condição da aba.

### O que não pode sair na resposta
O resultado já está gravado desde o envio. **Durante a rota, a API não pode entregar o que ainda não aconteceu:**

- nada de `endsAtUtc`, `endReason` ou `chambersCleared` gravado: a hora do fim revela até onde o golem chega;
- só as câmaras já vencidas pelo relógio (`rules.IsCleared`), sem o minério das próximas;
- nunca a carga, o quartzo ou as gemas, nem depois da volta;
- nunca `UserId`, `Player.Id`, `Incursion.Id`, e-mail ou nome da conta.

Depois da volta, a API diz se a rota foi limpa, mas não o motivo da parada: `OutOfFuel` e `OutOfAttack` falam da carga.

## 3. API

Convenções de sempre: camelCase, enums como nome, erros em `{ code, message }`.

### `GET /Shards/golems/world`
Só leitura: não cria rotas, não altera o jogador e usa `AsNoTracking`.

```json
{
  "serverTimeUtc": "2026-12-27T18:00:00Z",
  "active": [
    {
      "player": { "publicId": "4f2a9c1e-…", "name": "Mineiro 4F2A", "level": 27, "isBot": false },
      "activity": "Incursion",
      "incursion": {
        "route": 2, "name": "Medium",
        "chamberCount": 4, "chamberMinutes": 705,
        "sentAtUtc": "2026-12-26T13:30:00Z",
        "chambersCleared": [
          { "number": 1, "oreType": "Ruby", "quantity": 267 },
          { "number": 2, "oreType": "Emerald", "quantity": 167 }
        ]
      }
    }
  ],
  "returned": [
    {
      "player": { "publicId": "b81d03f7-…", "name": "Toca do Rubi", "level": 31, "isBot": false },
      "activity": "Incursion",
      "incursion": {
        "route": 1, "name": "Light",
        "chamberCount": 3, "chamberMinutes": 460,
        "sentAtUtc": "2026-12-26T08:00:00Z",
        "returnedAtUtc": "2026-12-27T07:00:00Z",
        "routeCleared": true,
        "chambersCleared": []
      }
    }
  ]
}
```
As quantidades são só ilustrativas, e `chambersCleared` foi encurtado no segundo item.

- `activity`: enum novo (`GolemActivity`), hoje só com `Incursion`. O bloco de cada atividade fica em campo próprio, para um uso novo entrar sem mudar os existentes. O front ignora atividade que não conhece.
- `returnedAtUtc` e `routeCleared` existem só em `returned`; em `active`, vêm `null`.
- `chamberCount` é o total de câmaras da rota, não o de vencidas.
- `chamberMinutes` deve sair da própria incursão (`EndsAtUtc` da câmara 1 menos `SentAtUtc`), e não da configuração atual, que pode ter mudado. Todo envio vence ao menos a câmara 1, então esse valor sempre existe.

Erro: `SkillLocked` (já existe) sem a skill `Incursions`.

### `POST /Shards/player/nickname`
Corpo (`SetNicknameReq`): `{ "nickname": "Toca do Rubi" }` ou `{ "nickname": null }`.
Resposta 200: `{ "player": PlayerRes }`.

Use o corpo como `SetNicknameReq?`, com `EmptyBodyBehavior.Allow` e sem `[MaxLength]`, como em `rename`.

### Campos novos em `PlayerRes`
| Campo | Tipo | Conteúdo |
|---|---|---|
| `publicId` | `string` | código público do jogador |
| `name` | `string` | como os outros o veem: apelido ou nome automático |
| `nickname` | `string \| null` | só o apelido, para preencher a edição |

### Erros novos (HTTP 400)
| Código | Quando | Mensagem sugerida |
|---|---|---|
| `InvalidNickname` = 57 | tamanho, caractere, "Mineiro" no começo ou termo bloqueado | "Apelido inválido: use de 3 a 20 letras ou números." |
| `NicknameTaken` = 58 | já em uso por outro jogador | "Este apelido já está em uso." |

## 4. Configuração (`Shards:Balance`)

Dentro de `Incursions`:
```json
"World": { "MaxItems": 20, "ReturnedHours": 48 }
```
O validador exige os dois maiores que 0. A lista de termos bloqueados fica fora de `Balance`, porque não é balanceamento.

## 5. Modelo de dados

- **`Player.PublicId`:** `Guid`, obrigatório e único. Os jogadores atuais recebem um valor próprio na migration (`gen_random_uuid()` como padrão da coluna).
- **`Player.Nickname`:** `string?`, até 20 caracteres.
- **`Player.NicknameKey`:** `string?`, o apelido em maiúsculas (`ToUpperInvariant`), com índice único. Vários `null` são permitidos.
- **`Player.IsBot`:** `bool`, `false` por padrão. Nenhuma rota altera esse campo.
- **Índice em `Incursion.EndsAtUtc`:** atende os dois grupos, porque os que estão em rota têm fim no futuro e os que voltaram, nas últimas 48 h.
- **Migration** `AddPlayerPublicIdentity`. O dono aplica no banco antes de publicar.
- **Exclusão de dados:** apelido e código ficam em `Player` e somem com ele. Nada a acrescentar em `DeleteAllAsync`.

**Cuidados:**
- `FindOrCreatePlayerAsync` trata qualquer violação de índice único como "outra requisição já criou o jogador". O apelido começa `null` e não interfere; não crie o jogador com apelido.
- Dois jogadores podem pedir o mesmo apelido ao mesmo tempo. Confira se já existe **dentro** de `ConcurrencyRetry.RunAsync`: quem perde a corrida viola o índice de `NicknameKey`, a ação se repete, encontra o apelido em uso e devolve `NicknameTaken`.
- Limite a consulta no banco, não em memória, e carregue jogadores e câmaras sem uma consulta por item. Não carregue `Gems`.

## 6. Checklist de mecânica nova

1. **Pontos de habilidade:** nenhuma skill nova. A lista abre com `Incursions` no nível 1 (jogador no nível 22 e `Deposits` 1).
2. **Missões da cadeia:** nenhuma. Ver a lista não é uma ação do jogador, e o apelido é opcional. Uma missão de interação cabe quando houver interação.
3. **Missão diária:** nenhuma. Dependeria de haver outros golens em rota e poderia travar o baú.
4. **Economia:** sem efeito. Nada entra ou sai, não há XP, e a simulação não precisa rodar.
5. **Front:** seção 8.

## 7. Testes sugeridos (`ShardsTests`)

**Lista**
- Em rota, a resposta não traz a hora do fim, o motivo nem câmaras futuras. Uma incursão que vai parar na câmara 2 e outra que vai limpar a rota, enviadas juntas, são indistinguíveis até a primeira parar.
- Uma câmara aparece assim que o relógio passa do fim dela.
- Ao terminar, o golem passa de `active` para `returned`, e continua lá depois da coleta.
- Depois de 48 h, some. Chamado de volta sem vencer nada, não aparece.
- Um golem em rota que também voltou há pouco aparece só em `active`. Com duas voltas recentes, vale a última.
- O próprio jogador não aparece. Sem a skill, `SkillLocked`.
- Respeita `MaxItems` em cada grupo e a ordem.
- `chamberMinutes` não muda se a configuração mudar durante a rota.
- A leitura não grava nada.

**Apelido**
- Grava, devolve e aparece para os outros. `null`, `""` e `"   "` voltam ao nome automático.
- 3 e 20 caracteres passam; 2 e 21, não. Acentos passam; emoji, quebra de linha e símbolos, não.
- "Rubi" e "RUBI" são o mesmo apelido. O jogador pode mudar só as maiúsculas do próprio.
- Dois pedidos simultâneos do mesmo apelido: um grava, o outro recebe `NicknameTaken`.
- "Mineiro 4F2A" e termos bloqueados são recusados.
- Os jogadores que já existem recebem códigos diferentes na migration.

## 8. Impacto no front (já feito)

- **Seção "Golens pelo mundo"** na aba Incursões, abaixo das rotas da semana: `golems-world`, em `golems-world.ts`.
- **Itens:** `golems-world-active-<publicId>` e `golems-world-returned-<publicId>`, com nome, nível, rota, câmara atual e minérios conquistados.
- **Trilha:** `incursion-track.ts`, extraída de `incursion-progress.ts` e usada nas duas telas. O golem anda pelo relógio corrigido e **para no fim da câmara atual** até a próxima consulta, para não anunciar uma vitória que não houve.
- **Atualização:** ao abrir a aba, a cada 60 s enquanto ela estiver visível e quando a página voltar ao foco. Uma falha aqui não mostra erro nem afeta o resto da aba.
- **Lista vazia:** "Nenhum outro golem em rota. Envie o seu!"
- **Apelido:** "Você aparece como Mineiro 4F2A", com botão de editar (`nickname-edit-btn`, `nickname-input`, `nickname-save-btn`), no mesmo modelo do nome da mina.
- **Constantes:** só o tamanho do apelido (3 a 20), validação de texto como `MINE_NAME_MAX`.
- **Models e erros:** interfaces novas, os campos de `Player` e os textos de `InvalidNickname` e `NicknameTaken`.

Skills (`skills.ts`), `deposit-info.ts` e `mission-list.ts` não mudam.

## 9. Também atualizar

`Shards/Shards.http`, `Shards/Docs/PLANO.md` e, no front, `docs/CONTRATO-FRONT.md`.

## 10. Fora desta versão

- **Bots.** Terão pedido próprio, logo depois deste. Ideia inicial: jogadores comuns no banco, com `IsBot`, que enviam e coletam o golem pelos mesmos serviços do jogo. Exigem uma tarefa em segundo plano, que o jogo ainda não tem, e uma solução para `Player.UserId`, que é obrigatório e único. A recomendação é que a tela deixe claro que são bots.
- **Interação direta entre golens.** A mecânica será definida pelo dono.
- **Incentivar** o golem de outro jogador, sem prêmio. Avaliar depois de ver o uso.
- **Não aparecer na lista.** Por ora, quem não escolhe um apelido já aparece sem identificação.
