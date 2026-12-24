---
name: sincronizar-contrato
description: Compara a API do Ancestral Shards no backend (rotas, requests, responses, enums e erros) com os models, o service e os textos de erro do front, e aponta as divergências. Use quando o backend mudou, antes de integrar uma rota ou campo novo, para conferir se o front está em dia com a API, ou para escrever um pedido ao backend.
---

# Sincronizar o contrato com o backend

O backend fica em `D:\Emanuel\Projetos\UniqueServer\UniqueServer` (peça acesso se não o tiver). **Leia, nunca altere.**

## 1. O que comparar

| Backend | Front |
|---|---|
| `UniqueServer/Controllers/ShardsController.cs` (verbo, rota, corpo) | `src/app/services/shards-api.ts` |
| `Shards/Model/Res/*.cs` e `Shards/Model/Req/*.cs` | `src/app/models/shards.model.ts` |
| Enums em `Shards/Model/DTO/` (`OreType`, `SkillType`, `MissionType`...) | tipos em `shards.model.ts` e os textos exibidos para cada valor |
| `Shards/Model/Errors/ShardsErrorCode.cs` | `SHARDS_ERROR_CODES` em `shards.model.ts` e `MESSAGES` em `shards-errors.ts` |
| `Shards/Docs/PLANO-FRONT-*.md` | `docs/CONTRATO-FRONT.md` |

Compare campo a campo: nome em camelCase, tipo, `?` do C# como `| null`, enum como string.

**Quando as fontes divergirem:** o código do backend mostra o que a API faz hoje; os `PLANO-FRONT-*.md` valem sobre o `docs/CONTRATO-FRONT.md`. Se o código contrariar um `PLANO-FRONT`, não escolha: relate como dúvida para o backend.

Confira também `git status` e `git log` do backend: mudança sem commit pode ainda não ser definitiva, e migration nova precisa estar aplicada no banco local.

## 2. Relatar
Antes de editar, liste as divergências, cada uma com arquivo e linha dos dois lados:
1. **Quebra o front:** rota, campo ou tipo que mudou ou sumiu.
2. **Falta no front:** rota, campo, enum ou erro novo.
3. **Sobra no front:** o que o backend não tem mais.
4. **Documentação:** `docs/CONTRATO-FRONT.md` desatualizado.

Se o pedido era só conferir, pare aqui. Se nada divergir, diga isso.

## 3. Ajustar o front (se o pedido incluir integrar)
- Interfaces escritas à mão; não gere cliente automático.
- `shards-api.ts` não tem lógica: quem trata a resposta é `game.store.ts`, conforme as convenções do `CLAUDE.md` (mineração aplica localmente; as demais ações refazem o `state`).
- Todo código de erro novo ganha texto em `MESSAGES`.
- Nada de balanceamento no front: custos, chances e metas vêm da API.
- Atualize o `docs/CONTRATO-FRONT.md` junto.
- Rode `npm run build` e `npm test -- --watch=false --browsers=ChromeHeadless`. Se a mudança aparece na tela, use a skill `testar-local`.

## 4. Pedir algo ao backend
Se faltar algo na API, não contorne no front. Escreva `docs/PEDIDO-BACKEND-<ASSUNTO>.md` seguindo `docs/PEDIDO-BACKEND-RENOMEAR-MINAS.md`:
- situação, origem e arquivos do backend lidos;
- regra nova e casos de borda;
- rotas, campos e erros, com exemplo de corpo e resposta;
- modelo de dados e migration, se houver;
- testes sugeridos;
- impacto no front, inclusive como ele se comporta enquanto o backend não muda.

Se o pedido já existir, atualize a **Situação** em vez de criar outro.
