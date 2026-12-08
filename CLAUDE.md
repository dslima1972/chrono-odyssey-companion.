# Chrono Odyssey Companion — contexto do projeto

Compêndio comunitário **não oficial** de **Chrono Odyssey**, em **português (pt-BR)**, publicado como **site estático no GitHub Pages**. O dono do projeto trabalha **somente pelo celular**: tudo precisa funcionar bem em tela pequena e ser editável sem computador. Uso pessoal e sem fins comerciais.

> Atualizado em 08/12/2026. Observação: o nome do repositório termina com um ponto (`chrono-odyssey-companion.`). Os links em `index.html` e no README incluem esse ponto. Se o repositório for renomeado, atualizar esses links.

> Outros documentos: `README.md` (visão geral do projeto e manutenção dos catálogos, atualizado em 27/11/2026) e `DESIGN_SYSTEM.md` (manual de identidade visual, versão 1.0, de 27/11/2026). Este arquivo é o contexto de trabalho para quem edita o código. Em caso de divergência sobre dados ou estrutura, conferir o que está no repositório — os arquivos de dados e o `index.html` mandam.

## Estrutura do repositório

```
index.html                          estrutura e navegação das páginas do site
assets/app.js                       toda a lógica (JS sem build, escrito de forma compacta)
assets/styles.css                   estilos globais
assets/map.css                      estilos da página Mapa
assets/images/classes/characters/<classe>.jpg   arte de capa de cada classe (nome em minúsculas: berserker.jpg...)
assets/images/classes/selection/<classe>.jpg    arte da lista de classes
assets/images/classes/characters/poses/<classe>/<pose>.png   poses do palco da página Classes
pages/classes/index.html            página Classes (palco, lista e painel de detalhes)
data/questlog-export.json           catálogo de armas exportado do Questlog (fonte principal)
data/armor-export.json              catálogo de armaduras
data/accessory-export.json          catálogo de acessórios
data/materials-and-chronotector-details.json    materiais e Chronotector
data/chrono-odyssey-recipes.json    receitas de crafting
data/equipment-descriptions-pt-BR.json          descrições de equipamentos em pt-BR
data/*-details-part-*.json          fichas detalhadas por categoria, divididas em partes, com manifestos
data/build-planner-details/         fichas em blocos pequenos para o Build Planner, com índice
data/weapons.json                   arquivo reserva vazio (fallback)
scripts/sync-item-details.mjs       consulta a ficha de cada item no Questlog e gera as fichas detalhadas
scripts/build-stat-index.mjs        gera índices compactos de estatísticas (rodado no deploy)
scripts/build-skill-animation-index.mjs   gera o índice das animações de habilidades (rodado no deploy)
scripts/build-dressing-room-index.mjs     gera o catálogo de conjuntos do Provador (rodado no deploy)
scripts/build-build-planner-data.mjs      gera os dados otimizados do Build Planner
.github/workflows/deploy-pages.yml         publica o site a cada push na main
.github/workflows/sync-questlog-details.yml  sincroniza detalhes (manual)
.github/workflows/optimize-build-planner.yml  gera os dados otimizados do Build Planner
```

Não há build, framework nem gerenciador de pacotes. Editar os arquivos direto.

## Dados

- `questlog-export.json`: `{ source, category: "weapon", pageCount, total: 648, items: [...] }`.
  - Cada item: `compoundId` (`item-11`), `id` (`"11"`), `name`, `icon` (caminho relativo ao questlog.gg), `grade` (0 a 4), `language`, `dbType`, `mainCategory` (`weapon`), `subCategory`, `createdAt`, `isDisabled`.
  - São 648 registros: **630 armas reais + 18 marcados "(Test)"**, que o site oculta. As 630 coincidem família por família com o Metabattle (por exemplo, battleaxe 34, chainswords 36, crossbows 36).
- `armor-export.json`: 511 armaduras. `accessory-export.json`: 63 acessórios. `chrono-odyssey-recipes.json`: 926 receitas.
- As fichas detalhadas são arquivos grandes e ficam **divididas em partes** (`weapon-details-part-*.json`, `armor-details-part-*.json`, `accessory-details-part-*.json`), cada categoria com seu manifesto (`*-details-manifest.json`). Não editar as partes à mão: elas são geradas pelos scripts e workflows.
- `subCategory` → tipo de arma (`SUBCATEGORY_LABELS` em app.js): greatsword, longsword (Sword and Shield), dualswords (Dual Blades), longbow (Bow), crossbows, rapier, staff, magicorb (Manasphere), spellbook (Grimoire), lance, halberd, mace, chainswords (Chain Blades), hatchets (Twin Axes), battleaxe, sabre, wristblades, musket.
- `grade` → raridade: 0 Comum, 1 Incomum, 2 Raro, 3 Épico, 4 Lendário (cores pelas variáveis CSS `--common`, `--uncommon`, `--rare`, `--epic`, `--legendary`).
- As fichas detalhadas usam campos como `itemInfo`, `itemStats.stats`, `itemStats.suffixes`, `equipmentStats.attack.gearScore`, `equipmentGradeInfo`. O app mostra atributos, progressão de ataque por gear score e sufixos.
- Princípio do projeto: **nunca inventar, estimar ou completar** atributos, efeitos ou requisitos. Mostrar só o que a fonte fornece.

## Como o app funciona (`assets/app.js`)

- Os catálogos e as fichas são **arquivos locais em `data/`**: o frontend não depende de consultas em tempo real a serviços externos para carregar catálogos e fichas.
- `loadData()` lê os exports locais, aceita lista direta ou objetos com `items`/`pageData`/`records`/`registros`, remove `isDisabled` e registros "(Test)".
- As abas/views em `index.html` são: Visão geral, Armas, Armaduras, Acessórios, Classes, Habilidades, Materiais, Chronotector, Calculadora de crafting, Build Planner, Provador, Mapa, Busca global e Sobre.
- Aba **Arsenal**: busca por nome ou id, filtros de classe, tipo e raridade, lista ordenada por nome (pt-BR) e ficha da arma. Em telas até 760 px a ficha abre em tela cheia (`#mobile-detail`) com botão de voltar.
- A ficha carrega os detalhes de forma preguiçosa e procura o item pelo `id`. Se não achar, mostra mensagem e o link para a ficha no Questlog.
- Imagens das armas: `https://questlog.gg` + `icon`, com fallback de extensões (`.png`, `.webp`, `.jpg`, `.jpeg`) e ícone de texto quando falha.
- Aba **Classes**: `CLASS_DATA` (nome, armas, função, estilo, visão geral, pontos fortes e de atenção, combinações, Matrix) e `CLASS_MAP` (tipo de arma → classe). A arte de capa vem de `assets/images/classes/characters/<nome em minúsculas>.jpg`, com fallback em ícone.
  - Imagens de classe otimizadas em 08/12/2026: cerca de 900 px de largura, JPEG, ~30–45 KB cada (assassin 30,5 KB, ranger 23,4 KB, sorcerer 30,2 KB, swordsman 45,4 KB), commit `f0007bb`.
  - A imagem de capa (`class-cover`, em `assets/app.js`) e a imagem do palco (`stageImage`, em `pages/classes/index.html`) usam `loading="lazy" decoding="async"` desde 08/12/2026 (commits `6c1db7e` e `27eca3e`).
- **Build Planner**: builds guardadas no `localStorage` (biblioteca com carregar, duplicar e excluir), limite de 1 Special Perk por equipamento, peso total e comparador de builds. As fichas usadas pelo planejador ficam em `data/build-planner-details/`.
- **Habilidades**: catálogo de skills com animações (índice gerado em `scripts/build-skill-animation-index.mjs`).
- **Materiais e Chronotector**: catálogo de materiais e do sistema Chronotector, com fichas em `data/materials-and-chronotector-details.json`.
- **Calculadora de crafting**: usa as 926 receitas de `data/chrono-odyssey-recipes.json`.
- **Provador (dressing room)**: conjuntos com catálogo gerado em `scripts/build-dressing-room-index.mjs`.
- **Busca global**: busca em todo o site, com limite de resultados.
- Página **Mapa** (`#map-view`): painel de exploração de Setera, com categorias de recursos/coleta, masmorras/chefes, exploração (Beacons of Time e Bound Stones) e pontos de interesse. A cartografia e as coordenadas permanecem no mapa externo TH.GL (`https://chronoodyssey.th.gl/maps/Setera`); o Companion apresenta uma prévia ilustrativa e não replica localizações.
- **Cache**: os `?v=` de cache variam por recurso em `index.html` e no `fetch` dos dados (por exemplo `?v=20261206`, `?v=20261205`). **Sempre trocar o valor ao alterar CSS, JS ou dados** para o celular não servir versão antiga.

## Classes e armas (confirmado nas telas de seleção do jogo)

| Classe | Armas (o jogador usa 2 das 3) |
|---|---|
| Berserker | Chain Blades, Twin Axes, Battle Axe |
| Swordsman | Greatsword, Sword and Shield, Dual Blades |
| Ranger | Bow, Crossbow, Rapier |
| Paladin | Lance, Halberd, Mace |
| Sorcerer | Staff, Manasphere, Grimoire |
| Assassin | Sabre, Wrist Blades, Musket |

Nomes do jogo: Ranger (o Metabattle chama de "Archer") e Swordsman ("Swordman"). Assassin, Paladin e Sorcerer apareciam como ainda não jogáveis no beta. Os textos de classe são resumos próprios em português, baseados no guia do Icy Veins (`https://www.icy-veins.com/chrono-odyssey/classes`), com nota de confiabilidade na tela.

## Workflows

- **deploy-pages**: a cada push na `main` (ou manual), publica a raiz do repositório no GitHub Pages. Antes de publicar, roda `scripts/build-stat-index.mjs`, `scripts/build-skill-animation-index.mjs` e `scripts/build-dressing-room-index.mjs`. Execuções "cancelled" no histórico são só publicações substituídas por commits mais novos (`cancel-in-progress`).
- **optimize-build-planner**: manual ou em push que altere `scripts/build-build-planner-data.mjs` ou o próprio workflow. Executa `scripts/build-build-planner-data.mjs` e faz commit dos dados otimizados como `github-actions[bot]`.
- **sync-questlog-details**: **manual** (`workflow_dispatch`) no arquivo atual — o agendamento semanal que existia antes não está mais no workflow (conferido em 08/12/2026). Executa `scripts/sync-item-details.mjs` (cerca de 630 consultas à API `database.getItem` do Questlog, 300 ms de pausa, 4 tentativas), faz commit das fichas como `github-actions[bot]` e publica o site.
  - Se a **cobertura ficar abaixo de 95%**, o script falha e **preserva o arquivo anterior**.
  - O Questlog já bloqueou consultas automáticas uma vez (a primeira sincronização foi removida por isso). Se o workflow falhar com HTTP 403 ou 429, **não insistir nem aumentar a frequência**: voltar ao fluxo manual (exportar no navegador e enviar o JSON pela web do GitHub).

## Atualização manual do catálogo (fluxo de reserva)

1. Exportar o catálogo pelo navegador e salvar como JSON.
2. No GitHub: pasta `data` → **Add file → Upload files** → nome exato do arquivo (`questlog-export.json`, `armor-export.json`, `accessory-export.json` etc.) → commit na `main`.
3. O Pages republica sozinho. Se o formato do export mudar, adaptar o `loadData()` em vez de editar o JSON à mão.
4. Ao atualizar dados, atualizar os manifestos correspondentes quando houver inclusão, remoção ou divisão de arquivos, e preservar os identificadores dos itens (eles mantêm as associações com fichas e builds).

## Pendências (ordem sugerida)

1. **Conferir a execução do sync** na aba Actions e corrigir o que falhar (o workflow hoje é manual).
2. **Favoritos** (guardados no `localStorage`) e modo **PWA/offline** (manifest + service worker).
3. **Exportar/importar builds** e, depois, links compartilháveis de builds.
4. Trocar o texto fixo "data da exportação: 02/10/2026" em `loadData()` por um campo vindo do próprio arquivo.
5. **Fallback local para os ícones do Questlog** (hoje são hotlink) e validação de JSON/manifestos em CI antes do deploy.
6. Mapa: esclarecer ou embutir o mapa interativo em vez de só apontar para o TH.GL.

## Identidade visual
- Consultar **`DESIGN_SYSTEM.md`** antes de criar ou revisar páginas. Ele registra a identidade visual aprovada e as regras de consistência.
- A página **Classes** é a referência estética principal mais recente: tema escuro azul-carvão, superfícies discretas, Cinzel (títulos), Inter (textos), detalhes metálicos em dourado/bronze e acentos próprios por classe.
- Não tratar a paleta legada do `assets/styles.css` como referência visual definitiva para novos módulos; consultar o manual e alinhar estilos gradualmente quando houver revisão aprovada.
- Mobile-first: validar cada página em telas pequenas, preservar ordem lógica, alvos de toque adequados e não comprometer o desktop ao corrigir o mobile.

## Direitos autorais e termos de uso

- O jogo, suas imagens, ícones, logos e textos pertencem à Kakao Games e à Chrono Studio. Nomes e números de itens são informação factual, mas **imagens, ícones e arte são conteúdo protegido**.
- Os termos de uso do Questlog valem independentemente de direitos autorais (por exemplo, sobre acesso automatizado). Não foram verificados aqui: ler antes de ampliar a coleta.
- Mantenha: projeto **não comercial**, aviso de **projeto não oficial** (já no rodapé e na aba Sobre), **crédito às fontes** com link e coleta educada (pausas, sem paralelismo).
- Evitar copiar textos editoriais de terceiros (Questlog, Icy Veins, Metabattle). Resumir com palavras próprias e linkar a fonte.
- Se houver pedido de remoção (do Questlog ou da publisher), atender prontamente.

## Regras de trabalho

- Fazer mudanças em **branch** e abrir **PR** para o dono revisar pelo celular. Descrever em português o que mudou, em poucas linhas. (Exceção: em 08/12/2026, com aprovação do dono, as imagens otimizadas e o `loading="lazy"` foram commitados direto na `main`.)
- Nunca colocar tokens, chaves ou senhas no repositório.
- Ao mudar a estrutura de dados, a arquitetura ou o fluxo de atualização, **atualizar este arquivo** e trocar o `?v=` de cache.
- Não inventar dados do jogo. Se faltar informação, mostrar "não informado pela fonte".
- Texto da interface em pt-BR; nomes de itens, classes e armas permanecem em inglês, como no jogo.
