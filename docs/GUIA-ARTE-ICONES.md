# Guia de arte: ícones

Os ícones do jogo seguem o estilo retrô dos minérios (`GUIA-ARTE-MINERIOS.md`): pixel art de 16×16, gerada por script, sem licença de terceiros.

```bash
node docs/arte/icones/gerar.mjs      # grava public/icons/<nome>.png, public/icons/controls/<nome>.svg e a folha comparar.html
```

Na tela, use `<app-icon name="bolt" />` para objetos e `<app-control-icon name="close" />` para controles (`src/app/shared/icon.ts`).
Minérios usam `<app-ore-icon [ore]="tipo" />` (`src/app/shared/ore-icon.ts`), com os desenhos das cartas.

## Dois tipos

| Tipo | Exemplos | Estilo |
|---|---|---|
| **Objetos do jogo** | minas, depósitos, energia, poções, missões | colorido, `<app-icon>` |
| **Controles** | fechar, voltar, setas, editar, sair | uma cor só, a do texto: `<app-control-icon>`, traço de 2 pixels |

Um controle colorido compete com o conteúdo e esconde o que o botão faz: não misture.

## Regras

- Tons `0` (contorno) a `6` (brilho) no material principal; letras em `extra` para os outros.
- Reaproveite os materiais `GOLD`, `WOOD` e `STEEL`. Material novo só quando a cor identifica o objeto, como nas poções.
- Contorno fechado, sem preto puro. Luz do alto à esquerda; o tom `6` em poucos pixels.
- `size` em múltiplos de 16: **32** em títulos e na navegação, **16** dentro de botões e etiquetas.
- Confira na folha: em 32px, em 16px e em silhueta, sem se confundir com outro.
- O ícone é decorativo: o nome fica no texto ao lado ou no `aria-label`.
- Mesmo objeto em outra cor é uma entrada de `VARIANTS`, não um desenho novo.

## Ícone novo

1. Desenhe a grade em `ICONS` (ou em `CONTROLS`, só com `#`) e rode o script.
2. Acrescente o nome em `IconName` ou `ControlName`.
3. Olhe a folha ao lado dos outros e diga com o que ele se parece à primeira vista. Se lembrar outra coisa antes, refaça.

## O que já deu errado

| Tentativa | Parecia | O que resolveu |
|---|---|---|
| Martelo na diagonal | picareta | cabeça reta e cabo na vertical |
| Vagonete com duas aberturas | rosto | frisos verticais e rodas com cubo dourado |
| Lâmpada com dois pontos no filamento | rosto | filamento em Y |
| Mochila marrom, com fivela no meio | robô, depois baú | lona verde, uma tira só no meio e bolsos laterais |
| Baú do dia igual ao dos depósitos | a mesma coisa | variante roxa |
