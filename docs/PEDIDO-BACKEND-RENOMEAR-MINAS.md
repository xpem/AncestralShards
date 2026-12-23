# Pedido ao backend — renomear as minas

**Situação:** implementado no backend em 23/12/2026 (migration `AddMineName`). Em produção, aplicar a migration antes de publicar.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Referências lidas: `Shards/Service/MineService.cs`, `Shards/Service/ShardsMapper.cs` (`ToMineStateRes`), `Shards/Model/DTO/MineDTO.cs`, `UniqueServer/Controllers/ShardsController.cs`.

## Regra nova
O jogador pode dar um nome a cada mina que possui. Hoje o front monta "Mina N" a partir do `mineNumber`.

- Grátis e sem limite de vezes. Não mexe em vagonete, energia, inventário, missões nem diárias.
- De 1 a **20** caracteres (`string.Length`, a mesma contagem do `maxlength` do navegador), **depois** de normalizar:
  remover espaços das pontas e trocar sequências de espaços por um só.
- Caracteres de controle (`char.IsControl`, inclui quebra de linha e tabulação) são recusados, antes de normalizar.
- `null`, vazio ou só espaços: apaga o nome (`Name = null`) e a mina volta ao padrão "Mina N".
- Nomes repetidos são permitidos: o identificador continua sendo o `mineNumber`.
- Sem filtro de palavrões, porque só o dono vê o nome. Rever se as minas ficarem visíveis a outros jogadores.

## Mudanças na API

### Nova rota `POST /Shards/mines/{mineNumber}/rename`
Corpo (`RenameMineReq`): `{ "name": "Toca do Rubi" }` ou `{ "name": null }`.

Resposta 200 (`RenameMineRes`): `{ "mine": MineState }`, com o nome já normalizado.

Erros: `InvalidMineName` (400), `MineNotFound` (400), `ConcurrencyConflict` (409).
Use o corpo como `RenameMineReq?` e `EmptyBodyBehavior.Allow`, como nas outras rotas. **Não** ponha `[MaxLength]` no request: o erro
sairia como `ProblemDetails` e não como `{ code, message }`.

### Novo campo `name: string | null` em `MineStateRes`
`null` = sem nome próprio (o texto "Mina N" é do front). Preenchido em `ToMineStateRes`, passa a vir em `state.mines[]`, no `cart` de
`mine` e `collect-cart` e no `mine` de `production`, `upgrade-cart` e `unlock`.

**O campo precisa vir sempre, mesmo nulo.** O front só mostra o botão de renomear quando `name` está presente na resposta.

### Novo erro `InvalidMineName` (400)
Mensagem sugerida: "Nome inválido: use até 20 caracteres."

## Modelo de dados
- `MineDTO.Name`: `string?`, com `HasMaxLength(20)` em `ShardsDbctx`.
- Migration `AddMineName`: coluna opcional, sem valor padrão. As minas atuais ficam com `null`.
- O limite pode ser uma constante (ex.: `MineDTO.NameMaxLength`); é validação de texto, não balanceamento.

## Service
`RenameAsync(int uid, int mineNumber, string? name)`: validar antes de abrir o contexto e gravar dentro de `ConcurrencyRetry.RunAsync`.
A mina tem token de concorrência, então renomear durante uma mineração pode conflitar e precisa repetir.

## Testes sugeridos (`ShardsTests`)
- Renomear grava e devolve o nome; o `state` seguinte também o traz.
- Espaços nas pontas e repetidos são normalizados; 20 caracteres passam e 21 dão `InvalidMineName`.
- `null`, `""` e `"   "` apagam o nome.
- Quebra de linha e tabulação dão `InvalidMineName`, sem alterar o nome atual.
- Mina que o jogador não tem dá `MineNotFound`; a mina de mesmo número de outro jogador não muda.
- Coletar, trocar a produção e ampliar o vagonete mantêm o nome; renomear mantém o conteúdo do vagonete.

## Também atualizar
`Shards/Shards.http` (a nova requisição) e `Shards/Docs/PLANO.md` (a regra).

## Impacto no front (já feito)
- `MineState.name?`, `renameMine()` e o texto de `InvalidMineName`.
- Edição no cartão da mina (`mine-card.ts`). Com um servidor sem o campo `name`, o botão não aparece e tudo segue como "Mina N".
