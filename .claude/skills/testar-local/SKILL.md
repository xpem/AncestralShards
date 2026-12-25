---
name: testar-local
description: Sobe o backend e o front do Ancestral Shards contra o banco local e confere o jogo no navegador, em tamanho de celular. Use ao terminar uma mudança visível na tela, para reproduzir um bug no app, ou quando o usuário pedir para testar, rodar, subir ou abrir o jogo.
---

# Testar no app local

O `appsettings.Development.json` do backend aponta para **produção**. Por isso o teste usa sempre uma cópia própria do backend, presa ao banco local.

## 1. Subir o backend
**Nunca use um backend que já esteja no ar**, nem o da porta 44303: ele pode estar ligado à produção mesmo com os secrets em `localhost` (aconteceu em 25/12/2026, com o Visual Studio aberto). O `401` só prova que ele responde, não qual banco usa. Também não o encerre: é do usuário.

Suba sempre a cópia própria, com `run_in_background`, a partir da pasta do front (peça acesso à pasta do backend se não o tiver):

```bash
bash .claude/skills/testar-local/backend-local.sh "<pasta temporária da sessão>/backend"
```

O script confere as cinco `ConnectionStrings`, força o banco local e sobe em `https://127.0.0.1:44304`. Se ele disser `PARE`, avise o usuário; não altere os secrets nem procure outro caminho.

Espere o `401`:

```bash
curl -sk -o /dev/null -w '%{http_code}\n' https://127.0.0.1:44304/Shards/state
```

Erro de coluna ou tabela inexistente é migration pendente. Aplique no banco local, na raiz do backend (o hook `.claude/hooks/bloquear-banco-remoto.mjs` confere os secrets antes; se ele bloquear, relate o motivo):

```bash
dotnet ef database update --context ShardsDbctx --project Shards --startup-project UniqueServer
```

## 2. Subir o front
`preview_start` com `name: "ng-serve-local"` (porta 4201, com o proxy apontando para a cópia). Não use `ng-serve`: ele aponta para a porta 44303.

## 3. Endereço
Use sempre `http://127.0.0.1:4201`, não `localhost`: os cookies de `localhost` podem ter o login do usuário em produção.

## 4. Entrar e testar
1. `resize_window` com `preset: "mobile"`; o jogo é mobile primeiro.
2. Abra `http://127.0.0.1:4201/`. Se cair no login, use a **conta de teste do `CLAUDE.md`**. Não crie outra.
3. Exercite o que mudou, não só a abertura da tela. Localize os elementos pelo `data-ui`; `http://127.0.0.1:4201/?ids=1` mostra os nomes sobre a tela, mas só naquela carga da página.
4. Confira `read_console_messages` (erros) e `read_network_requests` (chamadas a `/api/Shards`).
5. Se a mudança mexe em ações do jogo, teste também um caso de erro, como falta de energia ou de recursos: deve aparecer o texto de `shards-errors.ts`.

Pode alterar os dados do banco local à vontade. Respeite o limite de 30 requisições a cada 10 s (`429`).

## 5. Encerrar e relatar
- Tire um screenshot, volte com `preset: "desktop"` e encerre só o que você iniciou (`preview_stop` no front e a tarefa em segundo plano do backend).
- Relate o que foi testado, o resultado e o que ficou sem testar. Cite os elementos pelo `data-ui`.
