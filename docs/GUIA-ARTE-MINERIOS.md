# Guia de arte: minérios

Como gerar a imagem de cada minério, hoje e no futuro, sempre no mesmo estilo.
Uso: cartas da coleção (`PEDIDO-BACKEND-COLECAO.md`) e, se quisermos, ícones do inventário.

**Situação:** as cartas usam o estilo **retrô**, em pixel art de 16×16. Há um segundo conjunto, em 3D, guardado e fora do jogo. Não misture os dois nas cartas.

| Conjunto | Fonte | No jogo |
|---|---|---|
| **Retrô (em uso)** | `docs/arte/minerios-retro/gerar.mjs` | `public/ores/<OreType>.png`, 16×16 |
| 3D (guardado) | `docs/arte/minerios/gerar.mjs` e os PNG da mesma pasta | não |

Comparação dos dois, com o primeiro desenho do rubi: `docs/arte/minerios-retro/comparacao.png`.

### Retrô: regras e como fazer um minério novo

- Grade de **16×16**, um caractere por pixel, no `gerar.mjs`: `.` é transparente e `0` a `6` são os tons, do contorno ao brilho.
- **Sete tons por minério**, com o do meio (`3` ou `4`) perto da cor da ficha (seção 3). Pedra ou outro material usa letras (`a` a `d`), como no geodo.
- **Contorno fechado** no tom `0`, sem preto puro. Luz do alto à esquerda; o tom `6` em poucos pixels.
- **Silhueta única**, conferida na carta bloqueada.
- Na tela, `image-rendering: pixelated` e tamanho **múltiplo de 16** (96px na carta, 176px na aberta), para os pixels saírem iguais.

```bash
node docs/arte/minerios-retro/gerar.mjs           # grava os PNG em public/ores e a folha comparar.html
```

Formas em uso: rubi lapidado de topo largo e ponta embaixo; safira em diagonal com duas pontas; esmeralda em coluna com duas menores; ametista em geodo quebrado; ouropigmento em leque de lâminas; jaspe em pedra bruta com veios; aragonita em estrela de prismas; turquesa em seixo alto com rede de veios; ágata em fatia de gota com faixas; citrino em losango lapidado.

**Testes:** hoje não há nenhum; todos os desenhados já entraram no jogo.
Entradas com `draft: true` vão para `docs/arte/minerios-retro/testes/`. Quando o backend criar o minério, tire o `draft`, confira se a chave é igual ao `OreType` e rode o script.

### Prompt para um minério novo (retrô)

Cole numa sessão do Claude Code neste projeto, trocando só `{NOME}`. As características do mineral são pesquisadas pela sessão, para um engano de quem pede não virar desenho errado. É para o Claude desenhar a grade, não para um gerador de imagens.

```text
Crie a arte retrô do minério {NOME}, no mesmo padrão dos que já existem.

Antes, leia docs/GUIA-ARTE-MINERIOS.md (parte do retrô) e as grades de docs/arte/minerios-retro/gerar.mjs.

Depois, pesquise o mineral na web, em pelo menos duas fontes confiáveis (de mineralogia, não lojas), e me diga em poucas linhas, com os links:
- nome em inglês, que será a chave em ORES (PascalCase);
- formas em que ele aparece na natureza, cor típica, brilho (metálico, vítreo, opaco) e o traço que o distingue dos parecidos;
- a forma que você escolheu desenhar e por quê: a mais reconhecível cuja silhueta ainda não foi usada.
Se o nome for ambíguo ou não for um mineral, pare e me pergunte. Se eu descrever algo que a pesquisa contradiz, avise antes de desenhar.

Então desenhe:
- Grade de 16x16 em ORES, com `draft: true`: "." transparente, tons 0 (contorno) a 6 (brilho), letras para outro material.
- Contorno fechado, luz do alto à esquerda, brilho máximo em poucos pixels.
- Silhueta diferente de todas as outras.
- Rode o gerar.mjs, abra o comparar.html e olhe o resultado ao lado dos outros: na carta, em 48px e em silhueta.
- Diga com o que o desenho se parece à primeira vista. Se lembrar outra coisa antes do mineral, refaça.
- Não mexa no jogo. No fim, mostre a comparação e diga qual ponto ficou mais fraco.
```

**O que já deu errado, para não repetir:**

| Tentativa | Parecia | O que resolveu |
|---|---|---|
| Rubi em bloco de topo plano | botão | gema lapidada, com ponta embaixo |
| Ouropigmento em placas empilhadas | barra de ouro | leque de lâminas |
| Ouropigmento com pontas finas sobre rocha | fogueira | lâminas largas de topo reto, sem rocha |
| Jaspe redondo | bola, e silhueta da ametista | contorno irregular e base achatada |
| Turquesa larga e baixa | silhueta do jaspe | seixo alto |
| Ágata em fatia redonda | alvo, e silhueta da ametista | fatia em gota, com ponta no alto |
| Citrino em cristal único sobre rocha | sino | gema em losango |

Formas já usadas: ponta para baixo (rubi), diagonal (safira), colunas (esmeralda), geodo (ametista), leque (ouropigmento), pedra bruta (jaspe), estrela (aragonita), seixo alto (turquesa), gota (ágata) e losango (citrino).

### 3D: refazer ou voltar a usar

```bash
node docs/arte/minerios/gerar.mjs --jogo          # PNG em docs/arte/minerios e WebP em public/ores
```

Para voltar ao 3D, troque a extensão em `oreImage` (`src/app/shared/ore-info.ts`) para `.webp` e tire o `image-rendering: pixelated` de `ore-card.ts`.
O `--jogo` usa o Chrome instalado; se ele estiver em outro lugar, informe o caminho na variável `CHROME`.

As seções 1 a 6 abaixo valem para o conjunto 3D ou para imagens de gerador. A conferência da seção 5 serve para todos.

## 1. Regras do estilo (3D ou gerador)

- **Uma imagem por minério.** O acabamento (bruto, polido, facetado) é a borda da carta, feita em CSS.
- **Imagem limpa:** sem moldura, texto, cenário ou mãos.
- **Silhueta única:** cada minério tem uma forma diferente, reconhecível em preto (a carta bloqueada usa a mesma imagem escurecida).
- **Luz sempre igual:** principal dourada, do alto à esquerda; contorno frio e discreto à direita.

## 2. Prompt fixo (só para gerador de imagens; o do retrô está acima)

Troque só os campos entre chaves. Mudou outra parte do texto? Então é um estilo novo: registre na seção 6 e gere todas as imagens de novo.

```text
Single game icon of a {MINERAL} specimen, {SHAPE}, main color {COLOR},
{DETAIL}. Stylized hand-painted fantasy game art, clean readable
silhouette, crisp planes, soft inner glow. Three-quarter view, centered,
filling 80% of a square frame. Warm golden key light from the upper left,
subtle cool rim light on the right. Plain flat neutral mid-gray background
(#808080), no cast shadow. No frame, no text, no hands, no scenery, no
extra objects.
Match the rendering style, lighting and framing of the reference image. Do not copy its shape or color.
```

A última linha só sai na geração do rubi, que ainda não tem referência.

## 3. Ficha dos minérios

As cores são as de `src/app/shared/ore-info.ts`; mantenha as duas iguais.

| `OreType` | `MINERAL` | `SHAPE` | `COLOR` | `DETAIL` |
|---|---|---|---|---|
| `Ruby` | ruby | squat, wide hexagonal crystal with a flat top | `#ff4f6d` | ember-like glow in the core |
| `Sapphire` | sapphire | elongated double-pointed crystal | `#4f7cff` | deep water-like reflections |
| `Emerald` | emerald | tall, slender hexagonal column with a slanted broken tip | `#3fd08a` | faint swirling inclusions |
| `Amethyst` | amethyst | broken geode bowl with crystals rising above the rim | `#b06cff` | dark stone shell |
| `Orpiment` | orpiment | fan of broad golden blades | `#ffc636` | flat blade tops |
| `Jasper` | jasper | rough stone with a flat base | `#b8452e` | ochre veins |
| `Aragonite` | aragonite | star-shaped cluster of prisms | `#f0bb80` | prisms radiating from the center |
| `Turquoise` | turquoise | tall rounded pebble | `#2fbfbd` | dark vein network |
| `Agate` | agate | teardrop slice | `#d97a55` | concentric bands around a crystal core |
| `Citrine` | citrine | diamond-shaped cut gem | `#f2ad1f` | bright central table |
| `Quartz` (opcional) | quartz | cluster of tall pointed prisms | `#d9d4e8` | milky translucent base |

O quartzo é moeda e não tem carta. O desenho retrô dele (`public/ores/Quartz.png`) só aparece como ícone, em `<app-ore-icon>`.

O detalhe é do próprio cristal, não do elemento. Os elementos são chacras e têm símbolos próprios, gerados por `docs/arte/chacras/gerar.mjs`.

## 4. Passo a passo (só para gerador de imagens)

### Primeira vez: criar a referência
1. Gere o rubi sem a última linha do prompt, até chegar ao estilo desejado.
2. Guarde o original em `docs/arte/minerios/Ruby.png`. Ele é a **imagem de referência**.
3. Anote na seção 6 o gerador, a versão, as configurações e, se houver, a seed.

### Cada minério
1. Preencha a linha dele na ficha (seção 3), com uma silhueta que nenhum outro use.
2. Gere com o prompt completo e **o rubi anexado como referência**. Anexe sempre o rubi, não a última imagem gerada, para o estilo não ir mudando aos poucos.
3. Use o mesmo gerador, versão e configurações da seção 6.
4. Confira a lista da seção 5.
5. Guarde o original em `docs/arte/minerios/` e exporte para o jogo.

### Arquivos

| | Original | No jogo |
|---|---|---|
| Pasta | `docs/arte/minerios/` | `public/ores/` |
| Nome | `<OreType>.png` | `<OreType>.webp` |
| Tamanho | 1024×1024 ou maior | 512×512, até cerca de 60 kB |
| Fundo | o que o gerador entregar | transparente |

O nome é o valor exato de `OreType`, com maiúscula (`Ruby.webp`): o servidor de produção pode diferenciar maiúsculas de minúsculas.
O front monta o caminho pelo tipo e, se o arquivo faltar, mostra um cristal genérico.

## 5. Conferência

- [ ] Ao lado das outras imagens, parece da mesma coleção (luz, traço, enquadramento).
- [ ] Reconhecível a 48px.
- [ ] Reconhecível como silhueta preta e diferente das demais.
- [ ] A cor lembra a da ficha.
- [ ] Sem moldura, texto, marca d'água ou objetos extras.
- [ ] Recorte sem halo cinza, sobre fundo claro e escuro.
- [ ] A licença do gerador permite o uso no jogo.

## 6. Registro das gerações

Sem isto, não dá para repetir o estilo. Preencha a cada imagem aprovada.

| `OreType` | Data | Gerador e versão | Configurações e seed | Referência | Observações |
|---|---|---|---|---|---|
| os quatro | 25/12/2026 | `docs/arte/minerios/gerar.mjs` | 1024px, 9 amostras por pixel; formas e sementes no próprio código | não se aplica | PNG já sai transparente; sem licença de terceiros |

**Se o gerador mudar ou sair do ar:** gere de novo um minério já aprovado, com o rubi como referência, e compare. Se ficar diferente, refaça o conjunto inteiro em vez de misturar estilos.
