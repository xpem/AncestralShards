# AncestralShards — Frontend

<!-- Modelo de CLAUDE.md para o repositório do front. Copie para D:\Emanuel\Projetos\AncestralShards\CLAUDE.md e ajuste. -->

## Projeto

Cliente web do jogo idle **Ancestral Shards** (mineração: o quartzo é a moeda básica; gemas e lapidação nas próximas etapas).
Angular, mobile primeiro, **sem SSR** (é um app logado e interativo).

## Backend

O backend fica em um repositório separado:

**Caminho:** `D:\Emanuel\Projetos\UniqueServer\UniqueServer` (módulo do jogo em `Shards/`)

Ao iniciar qualquer sessão que envolva o backend (rotas, models, regras), solicite acesso a esse diretório via `request_directory` antes de prosseguir.
**Não altere o backend a partir daqui:** se faltar algo na API, descreva o pedido (rota, campo, motivo) e deixe para a sessão do backend.

Documentos de referência (leia antes de mexer em qualquer chamada à API):

- `docs/CONTRATO-FRONT.md` (cópia local; o original não existe mais em `Shards/front/`) — contrato das rotas, interfaces TypeScript, erros e regras de tempo (**fonte de verdade**)
- `Shards/PLANO.md` — decisões e regras do jogo
- `Shards/Shards.http` — roteiro de requisições para testar à mão
- `Shards/PLANO-FRONT-OFICINA.md`, `PLANO-FRONT-CATALOGO.md`, `PLANO-FRONT-DEPOSITOS.md`, `PLANO-FRONT-ATAQUE.md`, `PLANO-FRONT-EXTRACAO.md` — contratos mais novos (oficina, catálogo de minérios, depósitos, ataque com prévia, extração). Onde divergirem do `docs/CONTRATO-FRONT.md`, valem estes.
- Código: `UniqueServer/Controllers/ShardsController.cs` e `Shards/Model/Res/`

## Stack e decisões

- Angular 20 (como o `XPEMInventory`), componentes standalone, **signals** para o estado, `HttpClient` + interceptor de token.
- Bootstrap 5 para telas de apoio; a tela principal do jogo pode ter CSS próprio.
- Proxy de desenvolvimento: `/api` → `https://localhost:44303` com `pathRewrite` removendo `/api` (o prefixo só existe em produção, via `UsePathBase`). Sem CORS.
- Autenticação: `POST /User/Session` devolve `{ token, refreshToken }`; token de 15 dias, refresh de 90 dias, renovado em `POST /User/Session/Refresh`.
- Reaproveite (copiando) do `D:\Emanuel\Projetos\XpemInventory\XPEMInventory`: `auth.service`, `token-interceptor`, `auth-guard`, login e `proxy.conf.json`.

## Estrutura

- `src/app/pages/` — telas (login, jogo)
- `src/app/services/` — um service por API (`auth`, `shards-api`) e a **store do jogo** (signals)
- `src/app/models/` — interfaces TypeScript do contrato (`docs/CONTRATO-FRONT.md`, seção 6)
- `src/environments/` — ambientes (dev/prod)

## Identificação de elementos (`data-ui`)

Para o usuário e o Claude citarem a mesma coisa na tela, todo componente e controle relevante leva `data-ui="nome"`.

- **Use `data-ui`, não `id`.** O `id` HTML é único na página e vários componentes se repetem (minas, missões, itens). `id` real só onde o código precisa de âncora única (ex.: `#habilidades`).
- **Nomes em kebab-case**, do geral ao específico: `<componente>[-<instância>][-<parte>]`. Botões terminam em `-btn`, links em `-link`.
  Ex.: `mine-card-2`, `mine-card-2-collect-btn`, `next-mine-skills-btn`, `skill-CartCapacity-upgrade-btn`, `tab-progress`, `signin-submit-btn`.
- **Instância repetida:** acrescente o identificador do dado (`mineNumber`, `type`, `oreType`, `stage`) com `[attr.data-ui]="'mine-card-' + mine().mineNumber"`.
- **Todo componente novo** recebe `data-ui` no elemento raiz e nos botões/campos principais.
- **Modo dev:** abrir o app com `?ids=1` (ex.: `http://localhost:4200/?ids=1`) mostra o `data-ui` de cada elemento sobre a tela (`src/app/shared/dev-ids.ts`).
  Vale só para a carga da página; recarregue com o parâmetro na URL.

## Convenções do jogo (importantes)

1. **Não coloque balanceamento no código.** Custos, chances, metas e recompensas vêm da API (`state.productions`, `state.nextMine`, `state.missions`).
   A única constante do front é o **limite de 100 do `times`** (o intervalo de energia vem em `player.secondsPerEnergy`).
   Exceção de validação de texto, não de balanceamento: o limite de 20 caracteres do nome da mina (`MINE_NAME_MAX`).
2. **Mineração:** aplique a resposta localmente (`player` + `drops` no inventário + missões mescladas por `type`). Nas demais ações, aplique o que veio e refaça o `GET /Shards/state`.
3. **Use o `times`** para minerar em lote; o limite é de 30 requisições a cada 10 s (`429`). Nunca dispare um POST por clique sem controle.
4. **Erros:** mapeie `code` → texto amigável em um único lugar. Em `409 ConcurrencyConflict`, repita a ação uma vez e refaça o `state`.
5. **Relógio:** use `serverTimeUtc` do `state` para corrigir o relógio do dispositivo; calcule energia e vagonete localmente e reconsulte o `state` quando a aba voltar ao foco.
6. Interfaces TypeScript **escritas à mão** (o OpenAPI tipa inteiros como `integer | string`, não gere cliente automático).

## Checklist de mecânica nova

Todo plano ou pedido ao backend de uma mecânica nova precisa responder a estes itens. Se algum não se aplicar, diga isso no documento.

1. **Pontos de habilidade:** qual skill libera a mecânica (nova ou existente), quantos níveis, e o nível de jogador e a skill exigidos (`SkillRequirements`).
2. **Missões da cadeia:** ao menos uma para liberar a skill e uma para o primeiro uso. A cadeia é linear: a missão só entra onde o jogador já consegue cumpri-la. Quem já fez a ação recebe a missão concluída.
3. **Missão diária:** avaliar se cabe uma. Ela só entra no sorteio se der para cumprir no dia, para não travar o baú.
4. **Economia:** de onde vêm e para onde vão os recursos, se há ciclo infinito e o efeito no XP. Rodar `Shards/Tools/simulate_economy.py` antes de fixar números.
5. **Front:** textos de erro, `data-ui`, skill e missões novas nas listas (`skills.ts`, `deposit-info.ts`, `mission-list.ts`).

Exemplo completo: `docs/PEDIDO-BACKEND-POCOES.md`.

## Como rodar

```bash
npm install
npm start              # ng serve, com o proxy apontando para o backend local
```

O backend local: abrir `D:\Emanuel\Projetos\UniqueServer\UniqueServer` e rodar o projeto `UniqueServer` (perfil `https`, porta 44303 (https)).
Banco de desenvolvimento: **Postgres 17 local** (`localhost:5432`, usuário `shards_dev`), com os bancos `Shards` e `User_Management`.

O backend só usa o banco local por causa dos *user secrets* do projeto `UniqueServer` (as cinco `ConnectionStrings`). O `appsettings.Development.json` aponta para o servidor, que é **produção**. Antes de testar, confira com `dotnet user-secrets list --project UniqueServer` (na pasta do backend) que todas apontam para `localhost`; se não apontarem, não altere dados. Isso não vale para um backend que já esteja no ar (ex.: Visual Studio): ele pode estar em produção mesmo assim. Para testar, use a skill `testar-local`, que sobe uma cópia presa ao banco local.

- Migrations do jogo: `dotnet ef database update --context ShardsDbctx --project Shards --startup-project UniqueServer`
- `User_Management` não tem migrations: as tabelas vieram de `dotnet ef dbcontext script --context UserManagementDbCtx`.
- Sem o Visual Studio: `dotnet run --no-launch-profile --urls https://localhost:44303` (pasta `UniqueServer/UniqueServer`, com `ASPNETCORE_ENVIRONMENT=Development`).

### Conta de teste

Conta do banco local, para testes no navegador. **Use esta e não crie outras.**

- E-mail: `testuser@example.com`
- Senha: `123456`

No banco local as sessões podem alterar dados à vontade. Nunca use esta conta nem crie usuários contra o servidor.
