---
name: testar-local
description: Sobe o backend e o front do Ancestral Shards contra o banco local e confere o jogo no navegador, em tamanho de celular. Use ao terminar uma mudança visível na tela, para reproduzir um bug no app, ou quando o usuário pedir para testar, rodar, subir ou abrir o jogo.
---

# Testar no app local

O `appsettings.Development.json` do backend aponta para **produção**. Só siga com o banco local confirmado.

## 1. Confirmar o banco local
Na pasta `D:\Emanuel\Projetos\UniqueServer\UniqueServer` (peça acesso se não o tiver), sem mostrar as senhas:

```bash
dotnet user-secrets list --project UniqueServer | sed -E 's/(Password|Pwd)=[^;]*/\1=***/I'
```

As cinco `ConnectionStrings` (Shards, UserManagement, Financial, Inventory, Bookshelf) devem ter `Host=localhost`. Se alguma não tiver, **pare e avise o usuário**; não altere os secrets.

O hook `.claude/hooks/bloquear-banco-remoto.mjs` repete essa conferência em `dotnet run`, `watch` e `ef`. Se ele bloquear, relate o motivo; não procure outro caminho.

## 2. Subir o backend
Veja antes se já há algo na porta 44303 (o usuário pode estar com o Visual Studio aberto):

```bash
curl -sk -o /dev/null -w '%{http_code}\n' https://localhost:44303/Shards/state
```

- `401`: já está no ar. Use-o e não o encerre no final. Ele pode estar com código antigo: se a rota nova não existir, peça ao usuário para reiniciar.
- `000`: suba com `run_in_background`, na pasta `UniqueServer/UniqueServer` do backend, e espere o `401`:

```bash
ASPNETCORE_ENVIRONMENT=Development dotnet run --no-launch-profile --urls https://localhost:44303
```

Erro de coluna ou tabela inexistente é migration pendente. Aplique no banco local, na raiz do backend:

```bash
dotnet ef database update --context ShardsDbctx --project Shards --startup-project UniqueServer
```

## 3. Subir o front
`preview_start` com `name: "ng-serve"` (`.claude/launch.json`, porta 4200). Não use o Bash para isso.

## 4. Entrar e testar
1. `resize_window` com `preset: "mobile"`; o jogo é mobile primeiro.
2. Abra `http://localhost:4200/`. Se cair no login, use a **conta de teste do `CLAUDE.md`**. Não crie outra.
3. Exercite o que mudou, não só a abertura da tela. Localize os elementos pelo `data-ui`; `http://localhost:4200/?ids=1` mostra os nomes sobre a tela, mas só naquela carga da página.
4. Confira `read_console_messages` (erros) e `read_network_requests` (chamadas a `/api/Shards`).
5. Se a mudança mexe em ações do jogo, teste também um caso de erro, como falta de energia ou de recursos: deve aparecer o texto de `shards-errors.ts`.

Pode alterar os dados do banco local à vontade. Respeite o limite de 30 requisições a cada 10 s (`429`).

## 5. Encerrar e relatar
- Tire um screenshot, volte com `preset: "desktop"` e encerre só o que você iniciou.
- Relate o que foi testado, o resultado e o que ficou sem testar. Cite os elementos pelo `data-ui`.
