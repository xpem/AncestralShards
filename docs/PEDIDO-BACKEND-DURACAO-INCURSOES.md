# Pedido ao backend: incursões mais longas

**Situação:** desenho fechado com o dono em 27/12/2026, implementado no backend no mesmo dia, falta publicar. Muda só o tempo; o prêmio fica como está. Fazer antes de `PEDIDO-BACKEND-GOLENS-MUNDO.md`.

Origem: sessão do front. O front não altera o backend; este documento descreve o que pedir à sessão do backend.
Referências lidas: `appsettings.json`, `IncursionService.cs`, `IncursionTests.cs`, `IncursionRunTests.cs` e `simulate_incursions.py`.

## 1. Motivo

As rotas duram de 4 a 16 horas, pouco para o que rendem. O jogador entra 1 ou 2 vezes por dia, então a incursão pode ocupar o golem por dias. O dono pediu cerca de 24 h na fácil e mais de 72 h na difícil.

## 2. Mudança

Só `ChamberMinutes`, em `Shards:Balance:Incursions:Routes`:

| Rota | Câmaras | `ChamberMinutes` hoje | Novo | Por câmara | Rota inteira |
|---|---|---|---|---|---|
| 1 (Light) | 3 | 80 | **460** | 7 h 40 min | 4 h → **23 h** |
| 2 (Medium) | 4 | 120 | **705** | 11 h 45 min | 8 h → **47 h** |
| 3 (Hard) | 5 | 192 | **900** | 15 h | 16 h → **75 h** |

Prêmio, quartzo, defesa e XP não mudam. Não há migration nem mudança na API.

**Por que 23 e 47 h, e não 24 e 48 h:** quem entra uma vez por dia, sempre perto do mesmo horário, encontraria o golem ainda a minutos de voltar e perderia um dia. A hora de folga evita isso.

**As três rotas cabem na semana:** somam 145 h de 168 h. Para quem entra uma vez por dia, ocupam 1 + 2 + 4 = 7 dias, sem folga. Se ele faltar um dia, a semana seguinte começa atrasada, mas nada se perde: a rota precisa só **sair** antes da virada, e a que está em andamento continua.

## 3. Efeitos

- **Incursões em andamento não mudam:** o fim de cada câmara foi gravado no envio.
- **O ganho por semana quase não muda.** Cada rota já só pode ser feita uma vez por semana; o tempo maior adia o prêmio, mas não o reduz. O dono decidiu manter o prêmio.
- **Chamar de volta** continua custando só o quartzo fixo da câmara atual, mas agora pode desperdiçar até 15 h de espera.
- **Missão `RouteCleared`:** passa a levar ao menos 23 h depois do envio, em vez de 4 h. A cadeia espera esse tempo na primeira vez.

### Simulação
`simulate_incursions.py`, 180 dias, com os perfis de 2 vezes por dia, diário e a cada 2 dias. Foram 100 sorteios em cada configuração. Vezes por semana em que cada rota é feita, nos últimos 28 dias:

| Perfil | Rota 1, hoje → novo | Rota 2 | Rota 3 |
|---|---|---|---|
| 2x por dia | 1,00 → 1,00 | 1,00 → 1,00 | 0,81 → 0,82 |
| diário | 1,00 → 1,00 | 1,00 → 1,00 | 0,54 → 0,54 |
| a cada 2 dias | 0,99 → 0,99 | 0,56 → 0,56 | 0,00 → 0,00 |

O que limita a rota 3 é o quartzo, não o tempo. O simulador supõe visitas em horário fixo e sem faltas, então não mede o atraso de quem falha um dia.

## 4. Checklist de mecânica nova

Não é mecânica nova. Skills, missões e diárias não mudam; a economia está na seção 3.

## 5. Testes

- `IncursionTests.cs`, linha 41: as durações esperadas passam de `{ 240, 480, 960 }` para `{ 1380, 2820, 4500 }`.
- `IncursionRunTests.cs` usa a rota 1 da configuração real: `ChamberMinutes` passa de 80 para 460, e o fim esperado, de 4 h para 23 h. O mesmo vale para a prévia testada em `IncursionTests.cs`.

## 6. Também atualizar

- `PROPOSAL` em `simulate_incursions.py`, `Shards/Docs/PLANO.md` e `Shards/Docs/SIMULACAO-ECONOMIA.md`, onde citarem as durações antigas.
- **Produção:** conferir se alguma configuração do servidor sobrepõe `Shards:Balance`.

## 7. Impacto no front

Nenhuma mudança de código: as telas usam `chamberMinutes` e `endsAtUtc` da API, e o contador já mostra dias ("3 d 03 h").
