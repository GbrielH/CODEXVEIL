# Arquitetura e decisões

## API do Muse (2026-12-20)

- **Rotas:** um catch-all `apps/web/src/app/api/v1/[...rota]/route.ts` chama `runApi`
  (`apps/web/src/lib/api/run.ts`): rota → chave → permissão → corpo → idempotência → ação →
  auditoria. A tabela de rotas fica em `lib/api/routes.ts`; cada rota reaproveita as consultas de
  `@codexveil/database` e os esquemas de `@codexveil/validation` que a tela já usa, então a API não
  aceita o que a tela recusaria.
- **Como a chave age como o dono:** bilhete curto emitido pelo banco + gancho `db_pre_request` do
  PostgREST (ver [`SECURITY.md`](SECURITY.md)). Alternativas descartadas: guardar a chave secreta
  do Supabase no site (contra a regra do projeto) e assinar JWT no site (o segredo do JWT não fica no
  banco nem no site).
- **Criação de personagem compartilhada:** o miolo de cada assistente saiu das Server Actions para
  `apps/web/src/lib/character-create/<sistema>.ts` (recebe cliente e usuário). As ações do site e a
  rota `POST /personagens` chamam o mesmo código: mesma validação, mesmos livros exigidos.
- **OpenAPI:** não gerado nesta versão; [`API.md`](API.md) e a tabela de rotas são a referência.

## Cutscene sincronizada (2026-12-21)

- **Arquivo fora do Supabase:** o vídeo vai do navegador ao Cloudflare R2 (`lib/r2.ts` assina S3 SigV4 sem
  SDK). O site nunca recebe os bytes. Imagens e livros continuam no Supabase.
- **Relógio do banco:** `campaign_cutscenes` guarda estado, posição e instante. O aviso chega pelo tempo
  real; cada tela pede a posição a `/api/cutscene`, que a calcula com a hora do banco, e anda pelo próprio
  cronômetro. Diferença maior que 0,6 s é corrigida; pausado, todos param no mesmo quadro.
- **App:** o mesmo vídeo HTML5 numa WebView (`cutscene-frame.tsx`). Um tocador nativo mudaria o
  `fingerprint` e tiraria o OTA dos aparelhos atuais.
- **Hora do servidor no site:** `lib/server-clock.ts` mede a diferença entre o aparelho e o servidor; as
  rolagens usam isso para saber o que é novo.
- **Ferimento num lugar só:** `cyberpunk-red/combat-state.ts` devolve as parcelas com nome e o deslocamento;
  ficha, ataques, mapa e painel do mestre leem dali, no site e no app.
- **Efeito do cromo:** `cyberpunk-red/effects.ts` diz o que cada uma das 96 peças faz (sempre ligada, botão,
  arma, espaço ou visual). Peça nova sem entrada ali faz o teste falhar.

## Música da mesa e Quadro ao vivo (2026-12-22)

- **Música:** o banco guarda a faixa e o ponto em que ela está. Cada navegador ou app na Call avisa o servidor, que manda o
  Spotify da própria pessoa tocar naquele ponto. O som sai do aparelho dela e nunca passa pela Call nem pela
  transcrição. O player do Spotify no navegador foi descartado porque exigiria entregar o token à página.
- **Quadro:** cada mudança chega pelo tempo real e é juntada em três vias (última versão salva, a local e a do banco),
  campo a campo (`board-merge.ts`). No mesmo campo, vale a edição de quem está com a tela aberta.
- **Voltar das ramificações:** cada pulo guarda de onde o mestre saiu, com posição e zoom, no `sessionStorage` da aba,
  por sessão da campanha (`branch-history.ts`, até 50 pulos). Vale entre quadros e entre o Quadro e o roteiro. Não vai para o
  banco: outra aba ou outro aparelho começa sem histórico.
- **Vídeo no Quadro:** o card aponta para o mesmo registro da Biblioteca e toca pela mesma cutscene. O envio é um só
  (`uploadCampaignVideo`, em `lib/video-upload.ts`) para as duas telas.
- **Crítico por sistema:** `naturalCheck` (`packages/domain`) decide, para site e app, se a rolagem tem crítico ou falha. O
  sistema vem da ficha ou da campanha. Um sistema novo com outro dado de acerto entra só ali.

## Momentos da mesa no app (2026-12-11)

- Os avisos do jogador no app ("Sua vez!", capítulo, troca de cena, revelação, personagem caído e PV
  crítico) ficam em `apps/mobile/src/components/campaign/table-moments.tsx`, montados uma única vez
  na raiz (`app/_layout.tsx`). A campanha vem da rota (`/campanha/[id]`) ou da campanha da ficha
  aberta (`/personagem/[id]`). Montar na raiz evita que as telas empilhadas do Stack abram várias
  vezes as mesmas assinaturas Realtime (canais `app-momentos-*`).
- As regras puras (`isHpCritical`, `startedChapter`, `effectsLevelFor`) vivem em
  `packages/domain/src/table-moments.ts`, usadas pelo site e pelo app.
- O nível de efeitos do app (`lib/effects.ts`) combina a preferência `motion` do perfil, o "reduzir
  movimento" do Android e a largura da tela.

## Catálogo de auras ativas e inativas (2026-11-19)

`DICE_AURAS` continua sendo o catálogo completo, necessário para mostrar temas planejados.
`INACTIVE_DICE_AURAS` identifica os botões desabilitados com “Em breve”, e
`ACTIVE_DICE_AURAS` é a fonte usada para seleção e concessão. A separação preserva nome, cor e
ícone dos temas pausados sem deixá-los utilizáveis. A mesma indisponibilidade é aplicada no
banco para que a interface não seja a barreira de autorização.

## Auras cinematográficas em atos (2026-11-17)

Uma arte raster não constitui a animação da aura. Os temas complexos seguem quatro atos no canvas:
entrada, preparação, impacto e dissipação. Personagem/monstro deve ser um recorte transparente e
independente; cenário, projéteis, partículas, tremor e reação permanecem code-native. A arte pode
se mover, inclinar e reagir, mas não deve ser usada como fundo opaco com apenas zoom lento.

`REVISED_SCENES` sobrepõe cenas que precisam dessa direção sem apagar a implementação anterior;
isso permite reaproveitar efeitos bons e adicionar golpes independentes. Assets corrigidos são
versionados com `-v2` até a validação visual, evitando sobrescrever a versão publicada.

## Arte raster nas auras complexas (2026-11-17)

As cenas continuam animadas pelo canvas 2D em `aura-fx.ts`, mas personagens e criaturas que
dependem de uma silhueta reconhecível podem usar recortes PNG transparentes em
`apps/web/public/efeitos/auras/`. O canvas aplica entrada, escala, tremor, partículas e luz sobre
o recorte, sem redesenhar a arte a cada quadro.

As auras Homem-Aranha, Akatsuki, Hisoka, Valorant e League usam arte de tela cheia com recorte
responsivo (`cover`), zoom lento e camadas de canvas. O tema Mario documenta o fallback: quando a
geração raster não produz um asset utilizável, a cena continua code-native com formas, partículas
e sprites já existentes, sem introduzir placeholder ou dependência externa.

## Composição da central Jogo (2026-11-11)

A rota web `campanhas/[campaignId]/jogo` é uma composição dos componentes já usados por Mapa,
Dados e Mesa, sem replicar regras de rolagem, mapa ou autorização. Um único `DiceProvider` envolve
a central. O `GameWorkspace` cuida somente da disposição responsiva e persiste larguras/estado dos
painéis no `localStorage`, isolado por campanha; dados continuam vindo das consultas existentes e
passando pelas mesmas políticas RLS. No app, a central é deliberadamente de jogador e mantém o
mapa na rota dedicada, que já concentra gestos, orientação e tela cheia.

## Adição de Ordem Paranormal RPG 2 (2026-11-12)

`packages/rpg-systems/src/ordem2` é um módulo isolado: ficha de dados por passo, motor de testes,
tabelas, bloco de criatura e o pacote de livro. Veja [`ORDEM2.md`](ORDEM2.md). Duas peças novas
podem servir a outros sistemas:

- **Imagens de livro** no bucket `book-assets` (por hash, conferido no navegador), enviadas pelo
  importador do site.
- **Missão pronta → campanha** (`startOrdem2MissionAction`): uma função pura
  (`ordem2MissionBlocks`) converte o pacote em blocos de roteiro, e a ação cria a sessão
  (`createSessionBlocks`, em lote), as criaturas e os mapas, copiando as imagens para
  `campaign-media`.

`BookText` passou a mostrar citações (`> `) como caixas de "leia em voz alta".

## Modo Festa (2026-12-18)

Não é um sistema de RPG: é um modo de jogo à parte, sem ficha. As regras ficam em
`packages/domain/src/party`, o acesso em `packages/database/src/queries/party.ts` e todo o estado mora
no banco (`party_state`). Site (`/festa`, tela do mestre) e app (`/festa`, tela do jogador) só desenham
e chamam as funções; o Realtime avisa pela versão da sala. Detalhes em [`MODO_FESTA.md`](MODO_FESTA.md).

## Adição de Cyberpunk RED (2026-12-17)

`packages/rpg-systems/src/cyberpunk-red` é um módulo isolado: ficha JSON, regras, criação, pacote de
livro e `play.ts`, com o que acontece na mesa (testes, ataque, recarga, loja, terapia). Esse último
recebe a função de rolar dados como parâmetro, então site e app usam o mesmo código e só desenham a
tela. Nenhum dado do livro está no módulo. Nas fichas, toques seguidos gravam em fila, sempre sobre a
última versão salva. O tema é a classe de escopo `.cp-theme`. Detalhes em
[`CYBERPUNK_RED.md`](CYBERPUNK_RED.md).

## Adição de O Som das Seis (2026-12-10)

`packages/rpg-systems/src/som-das-seis` é um módulo isolado com os dados do livro (CC BY-SA 4.0)
embutidos, sem pacote de livro: ficha JSON, regras (testes, combate, Cartas de Sina, duelo de poker,
montaria, XP) e regras de campanha. O web tem assistente, ficha com abas e a aba de campanha
`fronteira` (só para a Juíza, como a WORLD do Assimilação). O tema é uma classe de escopo
(`.sds-theme`) que sobrescreve os tokens de cor só dentro das telas do sistema. Detalhes em
[`SOM_DAS_SEIS.md`](SOM_DAS_SEIS.md).

## Adição de Triangle Agency (2026-11-03)

`packages/rpg-systems/src/triangle-agency` é um módulo isolado: ficha JSON, regras 6d4, ARC,
validação, cálculos e pacote de livro. Ele só implementa o contrato comum `RpgSystem`; não importa
regras ou estruturas de D&D, Tormenta20 ou Assimilação. Web e mobile têm assistentes e fichas
específicos. O texto integral do livro entra em tempo de uso por pacote privado importado.

## Visão geral

```
┌───────────────────────┐   ┌────────────────────────┐
│ apps/web (Next.js 16) │   │ apps/mobile (Expo 57)  │
│ Server Components     │   │ Expo Router            │
│ Server Actions        │   │ supabase-js + SQLite   │
└──────────┬────────────┘   └───────────┬────────────┘
           │   pacotes compartilhados (TypeScript puro)
           │   domain · rpg-systems · validation · database · ui
           ▼                            ▼
┌──────────────────────────────────────────────────────┐
│ Supabase: Postgres (RLS) · Auth · Storage · Realtime │
└──────────────────────────────────────────────────────┘
```

Não existe servidor de aplicação próprio. Web e mobile falam direto com o Supabase usando
apenas a **publishable key**, e toda autorização é feita no Postgres (RLS, GRANTs por coluna e
funções SQL). A interface nunca é tratada como barreira de segurança.

## Monorepo

pnpm workspaces e Turborepo. Os pacotes exportam o código-fonte TypeScript direto
(`"exports": { ".": "./src/index.ts" }`), sem etapa de build. O Next.js os transpila
(`transpilePackages`) e o Metro os resolve no mobile. Assim, uma alteração num pacote aparece
nos dois apps sem republicar nada.

| Pacote        | Depende de                                   | Responsabilidade                                                                                                                                                      |
| ------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain`      | (nenhum)                                     | Regras de negócio puras: permissões por papel, motivos de recusa de convite, dano, cura e descanso, inventário, iniciativa, blocos, visibilidade, planos e `AppError` |
| `rpg-systems` | `domain`, `zod`                              | Contrato `RpgSystem`, registro de sistemas e módulo `dnd5e`                                                                                                           |
| `validation`  | `domain`, `rpg-systems`, `zod`               | Esquemas de entrada (formulários, blocos e uploads) usados pelos dois apps                                                                                            |
| `database`    | `domain`, `validation`, `supabase-js`, `zod` | Tipos do banco, consultas, autosave, Realtime e tradução de erros do Postgres                                                                                         |
| `ui`          | (nenhum)                                     | Tokens de design, emblema SVG, glifos e verificação de contraste                                                                                                      |
| `config`      | (nenhum)                                     | `tsconfig` base e configuração do ESLint                                                                                                                              |

Regra: **componentes visuais não são compartilhados**. A web usa HTML e Tailwind, e o mobile
usa React Native. O que é compartilhado são regras, tipos, validações, consultas e tokens.
Cada app tem seus componentes em `src/components`.

## Fluxo de dados

### Web

- **Leitura:** Server Components criam um cliente por requisição
  (`apps/web/src/lib/supabase/server.ts`, `@supabase/ssr` com cookies) e chamam as consultas de
  `@codexveil/database`.
- **Escrita simples** (criar campanha, convites, perfil): Server Actions validam com
  `@codexveil/validation` e chamam a consulta correspondente. O RLS valida de novo no banco.
- **Escrita interativa** (ficha, cena, combate e roteiro): Client Components usam o cliente do
  navegador (`lib/supabase/browser.ts`), o `Autosaver` e as funções atômicas (RPC).
- **Sessão:** `src/proxy.ts` (o antigo `middleware` do Next 16) renova o token a cada
  requisição e redireciona rotas privadas para `/entrar`, sinalizando quando a sessão expirou.

### Mobile

- Um único cliente `supabase-js` (`apps/mobile/src/lib/supabase.ts`) guarda a sessão no SQLite
  privado do app (`expo-sqlite/kv-store`) e pausa a renovação do token em segundo plano.
- As telas usam as mesmas consultas de `@codexveil/database` e as mesmas regras de
  `@codexveil/domain` e `@codexveil/rpg-systems` que a web.

## Sistemas de RPG extensíveis

A camada central (campanhas, participantes, sessões, armazenamento) não conhece regras de
nenhum sistema. Um personagem guarda:

- `characters.sheet`: JSON **somente com valores informados pelo usuário**, validado e migrado
  pelo módulo do sistema (`parseSheet`). Valores derivados (modificadores, bônus, CA) são
  sempre calculados por `computeDerived` e nunca gravados.
- Tabelas genéricas para o estado de jogo: `character_resources` (trilhas como vida, dados de
  vida, espaços de magia e moedas), `character_conditions`, `character_items` e
  `character_abilities` (com `data` livre por sistema).

O contrato está em `packages/rpg-systems/src/types.ts`. Cada sistema define o esquema e a
versão da ficha, a ficha padrão, os cálculos derivados, o resumo para listas, as trilhas
iniciais, as condições (com as regras, as condições impostas e as que ficam ao terminar) e as
durações oferecidas, a ficha de estatísticas de criaturas, os valores de combate para a cena,
as **regras de criação da campanha** (`campaignRulesSchema`, `parseCampaignRules`,
`describeCampaignRules`; gravadas em `campaigns.character_rules`) e a licença do conteúdo de
referência.

### Tormenta20

Segundo sistema (`packages/rpg-systems/src/tormenta20`, exportado em `@codexveil/rpg-systems/tormenta20`):
atributos (o valor já é o modificador; compra por 10 pontos ou rolagens), as 29 perícias
(metade do nível + atributo + treino de +2/+4/+6), PV e PM por classe (multiclasse ganha PV de
nível seguinte), Defesa (10 + Des + armadura + escudo; armadura pesada não soma Des), carga em
espaços, as 35 condições com os efeitos codificados (penalidades, inclusões e agravamento),
recursos (PV, PM, T$), ficha de ameaça e regras de campanha. O livro declara as regras como
Conteúdo Open Game (OGL 1.0a), mas o conteúdo do livro (raças, classes, poderes, magias, deuses,
equipamento, itens mágicos e ameaças) **não** fica no código: vem do pacote
`codexveil.tormenta20.book` (`books/pack.ts`) que o usuário gera do próprio exemplar
(`scripts/books/t20.py` + `t20_pack.py`) e importa em Meus livros; os pacotes de livro guardam o
sistema em `book_packs.system_id`.

### Criação guiada de personagens (D&D 5e)

A criação segue os passos do SRD 5.2.1 (classe → origem: antecedente, espécie e idiomas →
atributos → alinhamento → detalhes) e só oferece opções válidas para o personagem. A lógica
fica toda em `packages/rpg-systems/src/dnd5e/`, compartilhada por web, mobile e servidor:

- `srd/`: dados do SRD 5.2.1 (12 classes com habilidades do 1º ao 20º nível e a subclasse do
  SRD, 9 espécies, 4 antecedentes, talentos, idiomas, armas, armaduras, ferramentas,
  equipamento inicial, invocações, metamagia e as 339 magias com o cabeçalho técnico).
- `creation/draft.ts`: o rascunho (`Dnd5eDraft`), os métodos de atributo (conjunto padrão,
  compra de pontos e rolagem 4d6) e o esquema zod usado no servidor.
- `creation/choices.ts`: `listDnd5eChoices(draft)` devolve as escolhas que as regras exigem
  agora (perícias, ordens, estilo de luta, maestria, especializações, linhagem, talentos e as
  escolhas aninhadas deles, magias, equipamento), cada uma com o passo do assistente e as
  opções indisponíveis já marcadas com o motivo. `validateDnd5eDraft(draft, contexto)` confere
  tudo, inclusive regras que cruzam passos (perícia repetida, talento não repetível, listas do
  Iniciado em Magia, limites de 20 e 30, nível e métodos definidos pelo mestre).
- `creation/build.ts`: monta a ficha, as trilhas (PV, dados de vida, espaços de magia ou de
  pacto e usos de habilidades), as habilidades de classe, espécie e talentos, as magias, os
  ataques das armas iniciais e o inventário. CA, deslocamento, PV, salvaguardas, perícias e
  proficiência em Iniciativa seguem as regras do SRD.

Os livros oficiais escolhidos entram no rascunho (`sourcebooks`) e na ficha
(`identity.sourcebooks`); numa campanha valem os do mestre, e uma ficha pessoal só entra numa
campanha se usar apenas livros liberados (`dnd5eCampaignIssues`). A subida de nível
(`level-up.ts`, usada pelo site e pelo app) cobre a multiclasse do SRD 5.2.1 (pré-requisito de 13,
treinamentos da classe nova em `MULTICLASS_TRAINING`, espaços de magia pelo nível de conjurador
somado) e os talentos permitidos no aumento de atributo, com as escolhas de Habilidoso e Iniciado
em Magia.

As interfaces (`apps/web/src/components/characters/dnd5e-wizard/` e
`apps/mobile/src/app/(app)/personagem/novo.tsx`) só desenham as escolhas. Na web, a Server
Action repete a validação com as regras da campanha lidas do banco antes de gravar. A gravação
usa `create_character`, que cria ficha, trilhas, inventário e habilidades numa transação.

### Livros importados (D&D 5e)

O Codexveil traz só o SRD. O conteúdo de outros livros entra pela página **Meus livros**: o dono
importa um **pacote de livro** (JSON no formato `codexveil.dnd5e.book`, validado por
`parseBookPack` em `packages/rpg-systems/src/dnd5e/books/pack.ts`) gerado do próprio exemplar. O
navegador valida o arquivo e grava em lotes direto no banco (`importBookPack`), com a sessão do
usuário; o livro só fica visível para a mesa quando a importação termina (`is_ready`).

- **Atualização sem reimportar (2026-12-16):** veja
  [Atualização automática dos livros](#atualização-automática-dos-livros-2026-12-16).
- **Tipos de entrada:** texto do livro (`section`), classes, subclasses, espécies, antecedentes,
  talentos, magias, listas de magias, monstros e itens mágicos.
- **Na criação e na subida de nível:** `books/content.ts` converte as entradas para o formato das
  regras (`buildDnd5eBookContent`), e `books/active.ts` deixa esse conteúdo ativo para as funções
  de `creation/` e `level-up.ts`, que consultam o SRD e os livros (`listSpecies`, `listClasses`,
  `listSubclasses`, `listFeats`, `listSpells`). O assistente e a ficha ativam o conteúdo ao
  renderizar; no servidor, `withDnd5eBookContent` envolve a validação e a montagem. Conteúdo de
  2014 segue a orientação do Livro do Jogador de 2024: espécies sem aumento de atributo,
  antecedentes antigos com atributos e talento de origem à escolha, habilidades de subclasse de
  1º/2º nível no 3º e talentos gerais a partir do 4º.
- **Na campanha:** aba **Livros** com o leitor (texto, regras, monstros e itens, com busca); o
  mestre copia monstros e itens para a biblioteca (`livros/actions.ts`).

### Condições (D&D 5e)

`packages/rpg-systems/src/dnd5e/conditions.ts` traz as 15 condições do glossário do SRD
5.2.1 com as regras traduzidas e os efeitos em dados estruturados (vantagem e desvantagem por
tipo de jogada, falha automática em resistências, deslocamento 0, incapacitação, críticos a até
1,5 m, resistência a dano, imunidades, condições impostas e as que ficam). `dnd5eConditionEffects`
junta as condições ativas, inclusive as impostas por outras, e a ficha (web e app) aplica o
resultado aos números: iniciativa, ataques, testes de resistência e perícias perdem a
penalidade de Exaustão e ganham selos de vantagem, desvantagem ou falha; o deslocamento
respeita zero e reduções; valores passivos mudam ±5. Efeitos que só valem numa situação (com a
fonte do medo à vista, contra quem não o agarra) aparecem como lembrete, sem mudar o número.

Condições não têm duração própria no SRD: ela vem do efeito que as impôs. A duração é
informada ao aplicar, em rodadas, e fica no banco (`rounds_remaining` nos personagens,
`condition_rounds` nas instâncias da cena). A contagem diminui no fim do turno de quem tem a
condição: no combate, quando o mestre passa o turno; fora dele, pelo botão "Passar rodada" da
ficha. As funções `tick_*` fazem isso de forma atômica e devolvem o que terminou; regras
seguintes (Inconsciente deixa Caído) ficam no código do sistema, e o banco continua genérico.

**Para adicionar um sistema:**

1. Crie `packages/rpg-systems/src/<id>/` implementando `RpgSystem`.
2. Registre-o em `packages/rpg-systems/src/registry.ts` (`SYSTEM_IDS` e `systems`).
3. Crie uma migração que insira a linha em `public.rpg_systems`. A chave estrangeira impede
   personagens e campanhas de sistemas desconhecidos.
4. Crie a interface de ficha do sistema (`apps/web/src/components/sheets/<id>/` e o
   equivalente no mobile). As telas de campanha, sessão, mesa e biblioteca usam só o contrato
   e não mudam.
5. Documente a licença do conteúdo em [`CONTENT_LICENSES.md`](CONTENT_LICENSES.md).

## Concorrência e persistência

- **Ficha:** controle otimista. `characters.version` sobe a cada alteração (gatilho), e o
  cliente grava com `where version = <lida>`. Se nenhuma linha for afetada, há conflito, e o
  usuário escolhe entre recarregar e sobrescrever. O `Autosaver`
  (`packages/database/src/autosave.ts`) agrupa as edições (debounce), envia uma gravação por
  vez e só mostra "salvo" depois da confirmação do servidor.
- **Vida, recursos e quantidades:** funções atômicas no banco (`adjust_character_resource`,
  `adjust_item_quantity`, `adjust_session_entity_hp`). Mestre e jogador podem causar dano ao
  mesmo tempo sem que uma atualização se perca.
- **Recuperação:** `character_snapshots` guarda até 30 cópias automáticas da ficha (no máximo
  uma a cada 10 minutos) para desfazer perdas acidentais.
- **Sessões, anotações e encontros** também têm `version` incrementada por gatilho.

## Call: presença e estimativa de consumo

O LiveKit continua responsável somente pela mídia. O Codexveil estima minutos de participante no
Supabase: cada conexão aprovada abre uma linha em `call_presence`, site e app enviam heartbeat a
cada 60 segundos e encerram a linha ao sair. Intervalos abandonados terminam no último heartbeat;
o fim da sala e o encerramento automático de seis horas são limites adicionais.

A RPC `call_usage_month()` agrega todos os intervalos do mês no fuso `America/Sao_Paulo`, sem
expor identidades ou campanhas. A rota Next.js `/api/call/usage` combina esse total com
`LIVEKIT_MONTHLY_MINUTES`, que existe apenas no servidor: mestre/dono recebe números e jogadores
recebem somente os estados de alerta. Essa é uma estimativa operacional, não a fatura oficial do
LiveKit; reconciliação final continua sendo feita no painel do provedor.

As falas têm retenção curta: `transcript_segments` é apagada 24 horas depois do fim da call, mas a
sala e os cartões de Melhores Momentos permanecem. A limpeza combina chamadas oportunistas nas
consultas com o workflow já autenticado por `CLEANUP_SECRET`, de hora em hora. Foi preferido ao
`pg_cron` porque o agendamento do provedor não é reproduzível no PGlite; o modo horário da Edge
Function não executa a varredura de Storage, que continua semanal.

## Tempo real

Apenas tabelas que mudam durante uma partida são publicadas: participantes, personagens,
recursos, condições, cena, encontros e combatentes. O Realtime (Postgres Changes) aplica o RLS
a cada assinante. Mesmo assim, os clientes usam os eventos **apenas como sinal** para
recarregar os dados pelas consultas normais (`packages/database/src/realtime.ts`), com
agrupamento de rajadas. O status (`live`, `connecting`, `offline`) aparece na interface.

O canal fica `SUBSCRIBED` antes de o servidor terminar de assinar o Postgres, e mudanças nesse
intervalo não geram eventos (verificado contra o Supabase real). Por isso o estado só vira
`live` quando chega a mensagem de sistema do Postgres Changes (`status: ok`), com uma
salvaguarda de 5 s. Nesse momento, e a cada reconexão, os dados são recarregados uma vez.

O canal entra com o token que o cliente do Realtime tiver naquele instante. No navegador e no
app a sessão é carregada de forma assíncrona; se a tela assinasse antes, o Realtime criaria as
assinaturas com o papel anônimo e recusaria todas. Por isso `subscribeToChanges` chama
`realtime.setAuth()` antes de entrar no canal. Cada assinatura também usa um tópico próprio,
porque o supabase-js reaproveita o canal de mesmo tópico e a remoção é assíncrona. Os dois
problemas foram vistos no navegador em 2026-10-17.

## Erros

- `AppError` (`packages/domain/src/errors.ts`) tem códigos estáveis (`forbidden`, `conflict`,
  `not_found`, `session_expired`, `limit_reached`, `network`, `not_configured` etc.) e mensagens
  em português.
- `packages/database/src/errors.ts` traduz os erros do Postgres e do PostgREST. Os SQLSTATEs
  próprios são `CVLIM` (limite do plano, com o recurso no `hint`) e `CVARC` (campanha
  arquivada).
- Os erros nunca são escondidos: a causa original fica preservada em `cause` e a interface
  mostra uma mensagem compreensível.

## Design system

- Paleta oficial do redesign "Grimório Arcano" (2026-10-23): quase-preto `#0B0B0F`, violeta
  `#6B3BC6`, lavanda `#A88BFF`, marfim `#F5EDE7` e cinza `#4B4B5A`, com o mascote Tomo. As escalas
  mantêm os nomes antigos (`wine` = violeta, `parchment` = marfim) para não mexer nas telas. Cores derivadas em `packages/ui/src/tokens.ts`. Para a web, `packages/ui/scripts/build-css.ts`
  gera `packages/ui/css/tokens.css`; o mobile importa os tokens em `apps/mobile/src/lib/theme.ts`.
- O contraste das combinações usadas é verificado em teste (`contrast.test.ts`).
- O emblema e o logotipo são SVG originais (`brand.ts`). `pnpm brand:assets` gera todos os
  ícones (favicon, PWA, Android adaptativo e splash) a partir deles, sem imagens externas.
  **Cuidado:** os arquivos em `apps/mobile/assets/images/` entram na "impressão digital" do app
  (`runtimeVersion: fingerprint`); regenerá-los muda a versão e o APK instalado deixa de receber OTA.
  Só regenere os do app junto com um APK novo (por isso, em 2026-10-23, só os do site foram trocados).
- Fontes: Cinzel (títulos), Alegreya (textos de leitura) e Inter (interface). A web as serve
  pelo próprio domínio (`next/font`), e o mobile as embute no app (`@expo-google-fonts`).

## Planos e limites

As tabelas `plans` e `user_plans` e os gatilhos que aplicam `max_owned_campaigns`,
`max_owned_characters` e `max_members_per_campaign` já existem. Hoje só há o plano `free`, sem
limites (`null` = ilimitado), e não há cobrança, preço nem assinatura simulada. Só o backend
(`service_role`) altera o plano de um usuário.

## Decisões registradas

| Decisão                                                     | Motivo                                                                                                                                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase sem servidor próprio                               | RLS cobre a autorização. Edge Functions ficam para operações privilegiadas reais (e-mails, rotinas agendadas).                                                                  |
| Papel por campanha (`campaign_members.role`)                | O mesmo usuário é mestre numa campanha e jogador em outra.                                                                                                                      |
| Ficha como JSON validado mais tabelas de estado de jogo     | Os sistemas variam na estrutura da ficha. Vida e recursos precisam de atualizações atômicas e de Realtime por linha.                                                            |
| Segredos de NPCs numa tabela separada (`creature_gm_data`)  | O RLS é por linha. Separar a tabela garante que jogadores nunca recebam a coluna secreta, nem pelo Realtime.                                                                    |
| Roteiro em blocos JSON tipados (nunca HTML)                 | Validação no cliente (zod) e no banco (`is_valid_block_data`), sem XSS armazenado, e `schema_version` para evolução.                                                            |
| Posição dos blocos em `double precision`                    | Permite inserir entre dois blocos sem renumerar. `reorder_session_blocks` renumera quando necessário.                                                                           |
| Mídia privada com URLs assinadas                            | Capas, retratos e imagens de roteiro seguem a visibilidade do registro.                                                                                                         |
| Sem foto de perfil                                          | O usuário é identificado pelas iniciais. Menos dados pessoais e menos uso de armazenamento.                                                                                     |
| Imagens reduzidas no navegador                              | Redimensionar e regravar em WebP antes do envio poupa o armazenamento do Supabase; o bucket limita a 2 MB.                                                                      |
| Criação de personagem guiada por regras compartilhadas      | Web, mobile e servidor usam o mesmo motor (`listDnd5eChoices`, `validateDnd5eDraft`, `buildDnd5eCharacterFromDraft`).                                                           |
| Mestres não são donos de personagens das próprias campanhas | O mestre conduz com NPCs e monstros; a regra fica no banco (`CVGMC`), não só na interface.                                                                                      |
| Só conteúdo do SRD 5.2.1 no código                          | É o conteúdo oficial que a licença CC-BY-4.0 permite reproduzir; o repositório e o site são públicos, então nada de livro comercial vai para o código (prompt, §8).             |
| Livros do usuário no banco, na conta dele                   | Retomado a pedido em 2026-10-18: o dono importa o pacote do próprio exemplar (`book_packs`/`book_entries`); só ele e as mesas em que ele liberar o livro leem o conteúdo (RLS). |
| Arte oficial fora do projeto                                | Comprar os livros não dá direito de redistribuir a arte da Wizards num repositório e site públicos; o assistente usa ícones CC BY e o link oficial.                             |
| Classes só pela subida de nível                             | Classe, nível, subclasse e dado de vida não são digitados: a subida de nível (com multiclasse) recalcula vida, habilidades, magias e recursos.                                  |
| Seletor próprio com `<select>` nativo oculto                | Lista com o visual do sistema e busca, sem mudar a API dos formulários: o `<select>` oculto guarda o valor e recebe um evento de mudança real.                                  |
| Diálogos do app no visual do Codexveil                      | O alerta nativo do Android segue o tema do aparelho; o diálogo próprio usa a identidade e os botões do app.                                                                     |
| Largura padrão dos controles só sem outra largura           | Duas classes de largura não se resolvem pela ordem das classes (vale a ordem do CSS); `w-full` só entra sem outra.                                                              |
| Testes de RLS com PGlite                                    | Testam as policies reais sem Docker nem banco externo, na CI e em qualquer máquina.                                                                                             |
| Pacotes sem build                                           | Menos configuração, e o mesmo código é usado pelos dois apps.                                                                                                                   |
| Decoração do mapa no JSON `drawings`                        | Ícones SVG e retângulos de textura evoluem sem imagem no banco nem nova coluna; o site edita e site/app renderizam o mesmo formato compartilhado.                               |
| Masmorra própria normalizada pelo importador                | O gerador por semente devolve `ImportedDungeon`, igual ao JSON externo, e reaproveita paredes, portas, números, névoa e linha de visão sem dependência nova.                    |

## Catálogo do SRD, dados e turnos (2026-10-17)

- **SRD como dados estáticos:** `packages/rpg-systems/src/dnd5e/srd/data/*.json` (gerados por
  `scripts/srd/extract_srd.py` a partir do PDF oficial) carregados sob demanda por
  `loadSrdSpellTexts`, `loadSrdMonsters` e `loadSrdMagicItems`. Não ocupam o banco; o mestre
  copia o que usar para a campanha. Campos técnicos são traduzidos no código (`srd/catalog.ts`).
- **Dados:** expressões e rolagem local em `@codexveil/domain` (`combat/dice.ts`); nas campanhas
  a rolagem é do servidor. A ficha rola com vantagem/desvantagem vinda das condições.
- **Turnos:** `orderTurns` e `moveInTurnOrder` no domínio; regras de ações por modo em
  `dnd5e/turns.ts`; o resumo dos jogadores é mantido no banco por gatilhos.
- **Notificações:** app registra o token do Expo; o site e o app chamam a Edge Function depois
  de agendar/publicar uma sessão.

## Assimilação RPG

Terceiro sistema, em implantação por etapas (`docs/ASSIMILACAO.md`). O livro não tem licença
aberta: o código guarda só mecânicas e números, e os textos do livro não são reproduzidos.

### Call persistente (2026-11-15)

`components/call/active-call.tsx` (`ActiveCallProvider`, no layout autenticado) mantém a sala do LiveKit, a presença e a transcrição vivas enquanto a pessoa navega pelo app. A página da call só cede um elemento ("palco") onde o vídeo é desenhado por portal; fora dela aparece uma barrinha flutuante (microfone, voltar, sair). Desconexões que não foram pedidas (aba em segundo plano, rede) reconectam com token novo (até 3 tentativas); só registra a saída quando a pessoa sai, é removida ou a sala acaba.

## Atualização automática dos livros (2026-12-16)

Uma versão corrigida é o mesmo livro: quem já importou recebe a correção sem importar de novo, e o
servidor não entrega conteúdo a quem não importou.

| Parte                  | Onde mora                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| Arquivo original       | Storage, bucket privado `book-sources`, `{usuário}/{livro}.json`; metadados em `book_sources`    |
| Versões                | `book_packs`: `book_key`, `parser_version`, `patch_version` e `data_version` (a que a pessoa vê) |
| Leitor e a versão dele | `packages/rpg-systems/src/book-reader.ts` e `book-versions.ts` (`BOOK_PARSER_VERSIONS`)          |
| Reprocessamento        | `updateMyBooks` (`packages/database/src/queries/book-updates.ts`), com a sessão do dono          |
| Quem dispara           | `BookUpdater`, no layout do site e no app, ao abrir com a conta conectada                        |
| Errata                 | `book_patches`, aplicada só pelo banco; `scripts/books/patch.mjs` gera, confere e publica        |
| Edição do livro        | `private.book_editions`, o conteúdo mais novo; o banco copia para quem já importou               |
| Histórico e volta      | `book_revisions` e a página Meus livros (o app avisa e aponta para o site)                       |

**O arquivo guardado é o pacote `.json`, não o PDF.** O extrator (Python e OCR do Windows) roda fora
do Codexveil. Daí os caminhos de correção:

1. **Erro do leitor** (`books/pack.ts`): corrija, **aumente o número do sistema em
   `BOOK_PARSER_VERSIONS`** e publique. Cada livro é reprocessado na próxima visita do dono. Os
   jogadores da mesa veem a correção depois disso.
2. **Dado errado dentro do `.json`:** gere o pacote novo, rode `patch.mjs diff`, revise e publique a
   errata. Ela entra em todos os exemplares na hora.
3. **Texto corrido errado ou entrada nova que só existe no `.json` novo:** o Gabriel importa o
   arquivo novo em Meus livros. Como a conta dele é de criador, o livro vira a **edição** e chega a
   quem já tinha importado uma cópia, na próxima visita de cada um. Para aplicar em todos na hora,
   ou publicar a partir de outra conta: `patch.mjs edition <id do livro importado> "<resumo>"`.

**Regra da edição (2026-12-27, definida pelo Gabriel):** quem já enviou o livro, mesmo num arquivo
antigo, provou que o tem e recebe toda versão nova sozinho. Quem nunca enviou precisa enviar a
primeira vez. Detalhes que mantêm isso seguro:

- Saber o id do livro não basta. O banco confere (`private.proves_book_ownership`) se 80% das
  entradas da pessoa existem na edição e se pelo menos metade delas tem o mesmo texto. Se o livro
  tem parte do mestre, ela precisa ter metade dessa parte igual e 10% do livro todo; se não tem,
  20% do livro todo. Texto do mestre que se repete numa entrada de jogador não conta. Assim, copiar o que o jogador lê na mesa não rende o livro inteiro. Sem isso,
  o livro dela fica como está. Caso real: a cópia antiga do Tasha tem outras chaves
  em mais da metade das entradas e não passa; essa pessoa ainda precisa importar o arquivo novo.
- Só `service_role` e a conta de criador publicam. O arquivo de outra pessoa nunca vira edição.
- Um arquivo do criador em que falte algo da edição atual, lido por um leitor mais velho ou com
  menos de 98% do texto dela não a substitui.
- Cada visita aplica no máximo uma edição por chamada, e o site repete até acabar. O erro de um
  livro não impede os outros.
- Um arquivo mais completo que a edição, de quem nunca seguiu uma, fica como foi enviado.
- Quem segue uma edição não perde o que veio dela quando o leitor novo relê o arquivo antigo. Por
  isso, ao aumentar `BOOK_PARSER_VERSIONS`, publique também a edição relida com o leitor novo.

**Estabilidade.** A atualização mantém o id do livro e as chaves das entradas, que são o que a ficha
guarda (`livro:chave`), nunca remove entradas e não altera fichas. Entradas que o leitor novo não
traz são mantidas e contadas em `kept`. Se o leitor mudar uma chave, registre em `BOOK_KEY_ALIASES`
(nova → original).

**Campo ausente vira valor padrão.** Uma ameaça sem vida no pacote é gravada com 1 PV (Tormenta20).
Por isso o `patch.mjs diff` compara os pacotes já lidos, não os arquivos crus.

**Sistemas.** O mesmo leitor atende D&D, Tormenta20, Assimilação, Triangle Agency e Ordem 2. As
imagens do Ordem 2 ficam em `book-assets`; se o pacote passar de 30 MB, a cópia guardada vai sem elas.

**Livros importados antes disto** não têm arquivo guardado. Na primeira vez em que precisam ser
reprocessados, o arquivo é remontado do conteúdo da própria conta (`reconstructed = true`).
