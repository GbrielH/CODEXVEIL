# API do Muse (`/api/v1`)

O Muse é o assistente de IA de cada pessoa. Com uma **chave** gerada na própria conta, ele cria e
edita campanhas, sessões, roteiros, quadros, NPCs, mapas e personagens **como se fosse o dono
clicando**: a chave nunca faz algo que a conta dela não faria na tela, e nunca enxerga outra conta.

- Endereço: `https://<site do Codexveil>/api/v1` (o mesmo domínio do site).
- Formato: JSON em UTF-8. Ids são UUIDs estáveis.
- Versão: `GET /api/v1/health` devolve `{ "status": "ok", "api": "codexveil", "versao": "1.0.0" }`.

## 1. Gerar a chave

No site: **Perfil → Conectar o Muse → Gerar chave para o Muse**. São 5 passos:

1. **Permissões, nome e validade** (30, 90, 365 dias ou até revogar).
2. **Gerar**: a chave aparece **uma vez só** (`cvk_` + 48 caracteres). Copie na hora. O Codexveil
   guarda só o hash SHA-256 e o prefixo visível (`cvk_` + 6 caracteres). Se perder, revogue e gere
   outra.
3. **Colar no Muse**: a tela dá um texto pronto com endereço, chave e cabeçalho.
4. **Testar conexão**: faz `GET /whoami` com a chave e mostra o primeiro uso (data e hora).
5. **Pronto**: o que o Muse fizer aparece em **O que o Muse fez**, na mesma página.

No app, o Perfil tem um aviso com o atalho para essa página: gerar e revogar chaves é só no site.

Regras da chave:

- Só a sessão normal (login no site) gera, lista e revoga chaves. Uma chave não cria, muda nem
  revoga chave, e não lê a lista de chaves nem a auditoria.
- **Revogar** vale na hora: a chamada seguinte já recebe `chave_invalida`, inclusive a que já
  estava autorizada.
- Até 20 chaves ativas por conta.
- A chave nunca aparece em log, erro ou relatório. Não cole a chave em lugar público.

## 2. Permissões

| Permissão     | O Muse pode                                                                                     | O Muse não pode                           |
| ------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `ler`         | Ver campanhas, sessões, biblioteca, mapas, personagens e as suas anotações (sempre incluída).   | Ver o que você não vê na tela.            |
| `campanhas`   | Criar, editar e apagar campanhas; criar e revogar convites; mexer nas suas anotações.           | Agir como mestre onde você é jogador.     |
| `sessoes`     | Sessões, roteiro em blocos, quadros, revelações, liberar e ocultar trechos, e o combate.        | Liberar trecho não marcado sem confirmar. |
| `biblioteca`  | NPCs e monstros: criar, editar, apagar, liberar, ocultar; liberar NPC de ficha completa.        | Mostrar o segredo do mestre a jogadores.  |
| `mapas`       | Mapas, grade, tokens, névoa de guerra e mapa ativo.                                             | Mexer em mapa onde a tela não deixa.      |
| `personagens` | Criar ficha completa (mesma validação do assistente), editar e apagar os seus personagens.      | Criar personagem para outra conta.        |
| `imagens`     | Enviar imagens (retratos, capas, tokens, fundo de mapa, quadro e roteiro) e pôr no lugar certo. | Enviar para o que você não edita na tela. |
| `livros`      | Ler os livros importados e as regras dos sistemas.                                              | Importar, editar ou apagar livros.        |

**Permissão que faltou:** em Perfil → Conectar o Muse → Suas chaves → **Adicionar permissão**, o dono soma
permissões a uma chave ativa. A chave é a mesma e vale na chamada seguinte, sem reconectar. Tirar permissão
continua sendo revogar. A própria chave não consegue se dar permissão.

Papel na campanha vale como na tela: onde o dono da chave é **jogador**, a chave age como jogador
(não libera conteúdo, não vê roteiro só do mestre nem segredo do mestre, não vê a Humanidade de
ninguém, nem a do próprio personagem); onde é **mestre**, age como mestre.

## 3. Autenticação

Mande a chave em todas as chamadas (menos `health`):

```
Authorization: Bearer cvk_...
```

ou `X-Api-Key: cvk_...`.

## 4. Erros

Toda falha tem o mesmo corpo:

```json
{ "erro": { "codigo": "validacao", "mensagem": "Dê um nome ao mapa.", "campo": "name" } }
```

| HTTP | `codigo`               | Quando                                                                        |
| ---- | ---------------------- | ----------------------------------------------------------------------------- |
| 401  | `chave_invalida`       | Sem chave, chave errada, revogada ou expirada (a mensagem diz qual).          |
| 403  | `sem_permissao`        | A chave não tem a permissão, ou a sua conta não pode fazer isso.              |
| 404  | `nao_encontrado`       | Rota inexistente, ou id que a sua conta não enxerga (não confirma se existe). |
| 405  | `metodo_nao_permitido` | Método errado para o caminho (a mensagem lista os aceitos).                   |
| 409  | `conflito`             | A `versao` mandada não é a atual: leia de novo e repita.                      |
| 422  | `validacao`            | Dado inválido; `campo` aponta qual. Também confirmação que falta.             |
| 429  | `limite_excedido`      | Limite da chave; espere os segundos do cabeçalho `Retry-After`.               |
| 501  | `indisponivel`         | Recurso ainda não oferecido pela API (envio de imagens).                      |
| 503  | `indisponivel`         | O Codexveil não respondeu; tente de novo.                                     |
| 500  | `erro_interno`         | Erro do nosso lado.                                                           |

## 5. Limites, paginação, idempotência e auditoria

- **Limite por chave:** 300 chamadas por minuto e 20.000 por dia (constantes em
  `supabase/migrations/20261220120000_muse_api.sql`, função `api_key_begin`). Passou: 429 com
  `Retry-After`.
- **Corpo:** até 1 MB por chamada.
- **Listas:** `?limite=` (1 a 100, padrão 50) e `?cursor=`. A resposta é
  `{ "itens": [...], "total": N, "proximo_cursor": "50" | null }`.
- **Idempotência:** nas criações (`POST`), mande `Idempotency-Key: <texto único>`. Repetir a mesma
  chamada com a mesma chave de idempotência (por 24 h) devolve a primeira resposta, com o cabeçalho
  `Idempotent-Replayed: true`, sem criar de novo. A mesma chave de idempotência num caminho diferente
  é recusada. Liberar, ocultar e revogar são seguros de repetir.
- **Auditoria:** cada criação, edição, exclusão, liberação e ocultação fica registrada com a ação, o
  tipo e o id do alvo, a chave e a hora (nunca o corpo nem a chave). O dono vê em Perfil → Conectar o
  Muse → O que o Muse fez.
- Nenhuma chamada da API manda e-mail ou notificação que a tela não mandaria.

## 6. Formato dos dados

Os objetos devolvidos usam os nomes internos do Codexveil (em inglês, `camelCase`), os mesmos da
tela. Os corpos de criação e edição aceitam esses mesmos nomes; os campos próprios da API estão em
português (`versao`, `confirmar_nao_marcados`, `mestre`, `itens`, `titulo`, `nome`, `ficha`,
`mapa_id`, `blocos`, `sistema`). Edições (`PATCH`) mudam só os campos enviados.

Sistemas (`systemId` / `sistema`): `dnd5e`, `tormenta20`, `assimilacao`, `triangle-agency`,
`ordem2`, `cyberpunk-red`, `som-das-seis`.

## 7. Rotas

### Base

| Método | Caminho   | Permissão | O que faz                                                |
| ------ | --------- | --------- | -------------------------------------------------------- |
| GET    | `/health` | —         | API no ar e versão (sem chave).                          |
| GET    | `/whoami` | qualquer  | Dono, nome da chave, permissões, validade, primeiro uso. |

### Livros e regras

As cinco rotas abaixo são de leitura e exigem `ler` e `livros`. A permissão `ler` acompanha as
chaves geradas pelo site. Para liberar uma chave antiga, abra **Perfil → Conectar o Muse → Suas
chaves**, encontre a chave e toque em **Adicionar a permissão de livros**. Também dá para usar
**Adicionar permissão → Livros → Adicionar à chave**. O Muse continua conectado com a mesma chave.

A consulta usa a conta do dono da chave. Sem `campanha`, reúne seus livros prontos e os liberados
nas campanhas das quais participa. Com `campanha`, considera somente os exemplares liberados
naquela campanha e o papel da pessoa nela. Um jogador não recebe as páginas, ameaças e outras
entradas reservadas ao mestre, nem suas contagens. A chave de uma entrada escondida devolve 404.

| Rota                          | O que devolve                                                                          |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `GET /livros`                 | Exemplares com `id`, `chave`, `nome`, `sistema`, `categoria`, `entradas` e `por_tipo`. |
| `GET /livros/busca`           | Trechos com livro, seção, tipo e página quando disponível.                             |
| `GET /regras/:sistema`        | Regras dos livros e conteúdo incluído no Codexveil.                                    |
| `GET /regras/:sistema/guia`   | Cartões do Guia, com título, resumo, seção e blocos.                                   |
| `GET /regras/:sistema/:chave` | Regra completa identificada pela chave devolvida no catálogo.                          |

As listas recebem `limite` de 1 a 100, com padrão 50. A resposta traz `itens`, `total` e
`proximo_cursor`. Passe esse último valor em `cursor` para continuar. Também pode usar
`a_partir_de`, contando desde zero. A busca ignora acentos e diferenças entre maiúsculas e
minúsculas.

- `/livros` aceita `sistema`, `livro` e `campanha`. O filtro `livro` aceita o UUID do exemplar ou
  sua chave. O UUID distingue exemplares de pessoas diferentes.
- `/livros/busca` exige `termo` com até 600 caracteres e aceita os mesmos filtros. Os trechos vêm
  em ordem de livro e, dentro de cada livro, por relevância. `pagina` é `null` quando não há
  número disponível.
- `/regras/:sistema` aceita `tipo`, `busca`, `classe`, `circulo`, `campanha` e `livro`. O filtro
  `livro` restringe a consulta ao conteúdo importado. Exemplos de tipos são `poder`, `magia`,
  `item`, `condicao`, `pericia`, `classe`, `feat`, `spell` e `equipment`. O filtro `item` reúne
  também armas, armaduras e itens mágicos. Em D&D, `circulo=0` procura truques.
- `/regras/:sistema/guia` aceita `busca`. Cada cartão conserva os campos `key`, `section`,
  `title`, `summary`, `tags` e `blocks` do Guia. Um sistema sem cartões devolve uma lista vazia.
- Para abrir uma regra, use a `chave` inteira do catálogo. Mantenha o filtro `campanha` quando
  estiver consultando uma mesa específica. Uma chave importada distingue exemplar, tipo e entrada.
  As chaves do conteúdo incluído começam com `base:`.

Cada regra traz `chave`, `nome`, `tipo`, `fonte`, `descricao`, `custo`, `pre_requisitos`,
`pre_requisitos_lista` e `dados`. A lista estruturada contém objetos com `tipo`, `nome` e, quando
houver, `valor`. Por exemplo, `{"tipo":"nivel","nome":"Nível","valor":5}`. O texto original
continua disponível quando não for possível reconhecer um requisito. Os números em `dados`
seguem os campos da ficha. O custo das magias e poderes de Tormenta20 é em PM. Os preços dos
equipamentos seguem a unidade do sistema. `null` indica custo indisponível.

O detalhe de **Conjurar Monstro** em Tormenta20 inclui `resumo` com PV, deslocamento, atributos
e ordens reconhecidos no texto importado. Os valores que dependem da ficha ficam de fora.

O catálogo inclui condições e outros dados dos sistemas, além do SRD 5.2.1 de D&D. As respostas
com conteúdo do SRD ou de O Som das Seis incluem a licença correspondente. Os textos do SRD
podem estar em inglês.

```bash
curl -s "$API/livros?limite=10" -H "$KEY"

curl -sG "$API/livros/busca" -H "$KEY" \
  --data-urlencode "termo=lesao" \
  --data-urlencode "campanha=$CAMPANHA" \
  --data-urlencode "limite=5"

curl -s "$API/regras/tormenta20?tipo=poder&classe=inventor&limite=10" -H "$KEY"

curl -sG "$API/regras/tormenta20" -H "$KEY" \
  --data-urlencode "tipo=magia" \
  --data-urlencode "busca=conjurar monstro" \
  --data-urlencode "circulo=1"

curl -s "$API/regras/tormenta20/base:condition:abalado" -H "$KEY"
curl -s "$API/regras/dnd5e?tipo=magias&classe=mago&circulo=1&a_partir_de=0" -H "$KEY"
curl -s "$API/regras/tormenta20/guia?busca=combate&limite=3" -H "$KEY"
```

Só estas cinco rotas pedem `livros`. Uma chave antiga continua criando fichas, comprando veículos e
instalando cromo como antes, sem a permissão nova.

### Campanhas e convites

| Método | Caminho                                 | Permissão | Corpo / observação                                                                                         |
| ------ | --------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------- |
| GET    | `/campanhas`                            | ler       | As suas, como mestre e como jogador (`role`).                                                              |
| POST   | `/campanhas`                            | campanhas | `{ name, systemId, description?, characterRules?, creationQuestions? }`                                    |
| GET    | `/campanhas/:id`                        | ler       |                                                                                                            |
| PATCH  | `/campanhas/:id`                        | campanhas | `{ name?, description?, partySheetsVisible?, playersCanEditSheets?, characterRules?, creationQuestions? }` |
| DELETE | `/campanhas/:id?confirmar=<nome exato>` | campanhas | Como a tela, que pede para digitar o nome. Sem volta.                                                      |
| GET    | `/campanhas/:id/convites`               | ler       |                                                                                                            |
| POST   | `/campanhas/:id/convites`               | campanhas | `{ expiresInDays?, maxUses?, invitedEmail? }` → `{ id, codigo, link }`                                     |
| DELETE | `/convites/:id`                         | campanhas | Revoga o convite.                                                                                          |

### Sessões, roteiro e quadros

| Método | Caminho                            | Permissão | Corpo / observação                                                                       |
| ------ | ---------------------------------- | --------- | ---------------------------------------------------------------------------------------- |
| GET    | `/campanhas/:id/sessoes`           | ler       |                                                                                          |
| POST   | `/campanhas/:id/sessoes`           | sessoes   | `{ title, scheduledAt?, isPublished?, mode?, physicalDice?, isExtra? }`                  |
| GET    | `/sessoes/:id`                     | ler       |                                                                                          |
| PATCH  | `/sessoes/:id`                     | sessoes   | `{ versao, title?, scheduledAt?, isPublished?, mode?, physicalDice?, recap?, isExtra? }` |
| DELETE | `/sessoes/:id`                     | sessoes   |                                                                                          |
| GET    | `/sessoes/:id/musica`              | ler       | O que toca na mesa agora (ver "Música da mesa").                                         |
| POST   | `/sessoes/:id/musica`              | sessoes   | `{ acao: "tocar"\|"pausar"\|"retomar"\|"parar", musica? }`                               |
| GET    | `/sessoes/:id/roteiro`             | ler       | Blocos na ordem. Jogador só recebe os liberados.                                         |
| POST   | `/sessoes/:id/roteiro`             | sessoes   | `{ content, visibility?: "gm"\|"members", revealable?, position? }` (ver abaixo)         |
| PATCH  | `/roteiro/:id`                     | sessoes   | `{ content?, visibility?, revealable?, position?, confirmar_nao_marcados? }`             |
| DELETE | `/roteiro/:id`                     | sessoes   |                                                                                          |
| PUT    | `/sessoes/:id/roteiro/ordem`       | sessoes   | `{ ids: [todos os blocos, na nova ordem] }`                                              |
| POST   | `/sessoes/:id/liberar`             | sessoes   | `{ blocos: [ids], confirmar_nao_marcados? }` (em lote ou um só)                          |
| POST   | `/sessoes/:id/ocultar`             | sessoes   | `{ blocos: [ids] }`                                                                      |
| GET    | `/sessoes/:id/quadros`             | ler       |                                                                                          |
| POST   | `/sessoes/:id/quadros`             | sessoes   | `{ titulo, itens? }`                                                                     |
| GET    | `/quadros/:id`                     | ler       |                                                                                          |
| PUT    | `/quadros/:id`                     | sessoes   | `{ versao, titulo?, itens? }` (a lista inteira)                                          |
| DELETE | `/quadros/:id`                     | sessoes   |                                                                                          |
| GET    | `/quadros/:id/pdf`                 | ler       | PDFs do quadro (só o mestre).                                                            |
| POST   | `/quadros/:id/pdf`                 | sessoes   | Anexa um PDF (ver abaixo).                                                               |
| DELETE | `/quadros/:id/itens/:item`         | sessoes   | Tira o item. PDF e vídeo saem também do armazenamento (ver abaixo).                      |
| POST   | `/quadros/:id/videos`              | sessoes   | Envia um vídeo e cria o card (ver "Vídeo" abaixo).                                       |
| POST   | `/quadros/:id/itens/:item/video`   | sessoes   | `{ acao: "tocar"\|"pausar"\|"retomar"\|"fechar" }`, para a mesa inteira.                 |
| POST   | `/quadros/:id/itens/:item/liberar` | sessoes   | `{ confirmar?: true }` (ver abaixo)                                                      |
| POST   | `/quadros/:id/itens/:item/ocultar` | sessoes   | Esconde de novo dos jogadores.                                                           |
| POST   | `/quadros/:id/itens/:item/grid`    | mapas     | Imagem do quadro vira mapa com grade (ver abaixo).                                       |

**Blocos do roteiro** (`content`), os mesmos da tela: `paragraph`, `heading`, `subheading`,
`callout`, `gm_note`, `image`, `divider`, `list`, `checklist`, `npc_ref`, `monster_ref`,
`character_ref`, `content_ref`, `check`, `speech`. Exemplo: `{ "type": "paragraph", "data": { "text": "..." } }`.
`visibility: "gm"` é "só mestre"; `"members"` é "para jogadores". `gm_note` nunca vai para jogadores.

**Elenco:** só entra quem o mestre põe de propósito. Citar o nome num texto deixou de contar (o campo `citado` saiu).

**Liberar trecho não marcado:** como no painel da tela, liberar um bloco que não está marcado
"Para liberar na mesa" (`revealable: false`) exige `"confirmar_nao_marcados": true`; sem ele, a API
responde 422 com `campo: "confirmar_nao_marcados"`. Liberar publica a sessão (os jogadores só veem
sessões publicadas) e põe na Biblioteca dos jogadores o NPC ou monstro citado no trecho, se a chave
também tiver `biblioteca`.

**Itens do quadro** (`itens`), o formato da tela:

```json
[
  {
    "id": "a",
    "type": "note",
    "x": 0,
    "y": 0,
    "w": 200,
    "h": 140,
    "color": "amber",
    "text": "..."
  },
  { "id": "b", "type": "text", "x": 260, "y": 0, "w": 200, "h": 80, "text": "...", "size": "md" },
  {
    "id": "c",
    "type": "frame",
    "x": -20,
    "y": -20,
    "w": 520,
    "h": 220,
    "color": "slate",
    "title": "Ato 1"
  },
  { "id": "d", "type": "arrow", "from": "a", "to": "b" },
  {
    "id": "e",
    "type": "character",
    "x": 0,
    "y": 260,
    "w": 260,
    "h": 96,
    "name": "Kuroda",
    "characterId": "<id da ficha>",
    "locked": true
  }
]
```

Cores: `amber`, `violet`, `sky`, `emerald`, `rose`, `slate`. Tamanho mínimo 60. Itens `image` usam
um caminho de imagem já enviado (pela tela ou por `POST /imagens` com `uso: quadro`). Item fora do formato é recusado (422, `campo: itens.N`).
O quadro é só do mestre: jogador nenhum lê o quadro, só o que for liberado dele.

**Card de personagem** (`character`): `characterId` (NPC de ficha completa) ou `creatureId` (NPC ou inimigo
básico), sempre da Biblioteca da mesma campanha, mais `name`, o nome guardado para o caso de a ficha
sumir. O card põe o personagem no elenco da sessão. Escrever o nome dele num texto não põe mais.

**Quem fala** (`speech`): os mesmos `characterId` ou `creatureId`, opcionais, ligam o balão a um
personagem. A foto e o vínculo são só do mestre; o jogador recebe `speaker` e `text`.

**Música** (`music`): `name` e/ou `link` (um dos dois é obrigatório). Ao ler, o item traz `comando`, pronto para
colar no Discord (`m!p <link ou nome>`). Para tocar no Spotify da mesa, use `POST /sessoes/:id/musica` com o mesmo nome ou link.

**PDF** (`pdf`): só `application/pdf`, até 20 MB. Nasce oculto. Dois jeitos de anexar em `POST /quadros/:id/pdf`:

- Até 4 MB: mande o arquivo cru, com `content-type: application/pdf` e `?nome=Dossiê`.
- Até 20 MB: mande `{ "nome", "tamanho" }`. A resposta 202 traz `arquivo` e `enviar_para`; envie o arquivo com `PUT`
  para esse endereço e chame a rota de novo com `{ "nome", "arquivo" }`.

Liberar e ocultar usam as rotas de item do quadro, com `"confirmar": true` para liberar. O jogador recebe só o nome e
o arquivo, e só enquanto estiver liberado: `GET /revelacoes/:id/pdf` devolve um endereço temporário.

**Vídeo** (`video`): `{ "type": "video", "videoId": "<id do vídeo>", "name": "Abertura", x, y, w, h }`. O vídeo precisa ser
da mesma campanha. Para enviar um novo, `POST /quadros/:id/videos` em duas etapas:

1. Mande `{ "nome", "tipo", "tamanho" }`, com `tipo` `video/mp4` ou `video/webm` e `tamanho` em bytes. A resposta 202 traz
   `video_id` e `envio` (`metodo`, `url`, `cabecalhos`, `expira_em_segundos`). Envie o arquivo com `PUT` para `envio.url`.
2. Chame a mesma rota com `{ "video_id", "duracao"? }` (duração em segundos). Ela confere o arquivo e devolve o item criado
   (201). Também aceita um vídeo que já está na Biblioteca. Se o quadro já tem o card desse vídeo, devolve o mesmo (200).

```bash
V=$(curl -s -X POST "$API/quadros/$QUADRO/videos" -H "$KEY" -H 'content-type: application/json' \
  -d "{\"nome\":\"Abertura\",\"tipo\":\"video/mp4\",\"tamanho\":$(stat -c %s abertura.mp4)}")
curl -s -X PUT "$(echo "$V" | jq -r .envio.url)" -H 'content-type: video/mp4' --data-binary @abertura.mp4
ITEM=$(curl -s -X POST "$API/quadros/$QUADRO/videos" -H "$KEY" -H 'content-type: application/json' \
  -d "{\"video_id\":\"$(echo "$V" | jq -r .video_id)\",\"duracao\":42}" | jq -r .id)
curl -s -X POST "$API/quadros/$QUADRO/itens/$ITEM/video" -H "$KEY" \
  -H 'content-type: application/json' -d '{"acao":"tocar"}'
```

`tocar` abre o vídeo em tela cheia para todos, no site e no app. `pausar`, `retomar` e `fechar` valem para a mesa
inteira e respondem 409 se não é esse vídeo que está tocando. O jogador não recebe nada do vídeo antes do `tocar`.

Apagar o card, ou o quadro inteiro, apaga o vídeo do armazenamento e da Biblioteca, a não ser que outro quadro da campanha
ainda o use. Na rota do item, `arquivo_apagado` diz se o arquivo saiu. Tirar o card pelo `PUT` do quadro não apaga o arquivo.

**Imagem no grid:** `POST /quadros/:id/itens/:item/grid` cria um mapa na sessão do quadro, com a imagem e a grade
ligada, e já o mostra aos jogadores. Tudo é opcional: `{ nome?, colunas?, linhas?, mostrar? }`. Sem medidas, o lado maior
tem 30 quadrados e o outro acompanha a imagem. Com `"mostrar": false`, o mapa nasce fora da vista dos jogadores.

**Tempo real:** o que a API muda num quadro aparece sozinho na tela de quem está com ele aberto. Se a pessoa também
estiver editando, as duas mudanças são juntadas; no mesmo campo do mesmo item, vale a da tela.

**Bloqueio:** `"locked": true` prende o item no lugar na tela (arrastar por cima move o quadro). Omita para soltar.

Ao ler um quadro, cards e falas ligadas trazem `personagem: { id, nome, tipo, liberado }` (ou `null` se a
ficha não existe mais). É só leitura: pode devolver no `PUT` que é ignorado.

**Liberar um item:** `POST /quadros/:id/itens/:item/liberar`.

- `character`: o personagem aparece na Biblioteca dos jogadores (a chave precisa também de `biblioteca`).
  Resposta: `{ item_id, liberado, npc_id }`.
- `note`, `text`, `speech`, `image`, `pdf`: vira uma Revelação para todos. Como nada no quadro é marcado para os
  jogadores, exige `"confirmar": true`. Resposta: `{ item_id, liberado, revelacao_id }`; a primeira vez
  soma 1 à `versao` do quadro.
- `frame`, `arrow`, `music` e `video` não são liberáveis (422). Vídeo se toca, não se libera.

**Balão de fala** (`speech`), no roteiro e no quadro: `{ "type": "speech", "data": { "speaker": "Rocco",
"text": "Paga ou corre.", "color": "rose" } }`. No quadro, os mesmos campos vão no próprio item, com `x`,
`y`, `w` e `h`. Cores: as do quadro.

**Botões de ramificação e elenco** (só o mestre vê; o jogador nunca recebe):

| Método | Caminho                     | Permissão | Corpo / observação                                                                                       |
| ------ | --------------------------- | --------- | -------------------------------------------------------------------------------------------------------- |
| GET    | `/roteiro/:id/ramificacoes` | ler       | Botões do bloco, com `bloco_id` ou `quadro_id` e `cartao_id` do destino.                                 |
| PUT    | `/roteiro/:id/ramificacoes` | sessoes   | `{ botoes: [{ rotulo, destino }] }` (a lista inteira)                                                    |
| DELETE | `/roteiro/:id/ramificacoes` | sessoes   | Tira todos os botões.                                                                                    |
| GET    | `/sessoes/:id/elenco`       | ler       | Quem está na sessão: `anexado` (estrela à mão), `no_roteiro` (bloco de personagem) e `no_quadro` (card). |
| PUT    | `/sessoes/:id/elenco`       | sessoes   | `{ npc_id ou personagem_id, incluir?: true }`                                                            |

`destino` é `bloco:<id do bloco>` ou `quadro:<id do quadro>:<id do cartão>`. No quadro, os botões vão no
campo `buttons` do cartão: `[{ "id": "b1", "label": "Se atirarem", "target": "bloco:..." }]`.

### Sessão extra

`"isExtra": true` cria uma sessão com o selo "Extra", sem número (`number: null`), fora da numeração da campanha. A próxima
sessão comum segue a contagem. O `PATCH` também liga e desliga.

### Música da mesa

`GET /sessoes/:id/musica` devolve `{ estado, posicao_ms, sessao_id, faixa }`, com `estado` `tocando`, `pausada` ou `parada`. A
faixa traz título, artista, capa, duração e o link no Spotify. A música é uma por campanha.

`POST` com `"acao": "tocar"` exige `musica`: o link da faixa no Spotify ou só o nome. Só o mestre controla. A música toca na
conta de cada pessoa que está na Call e conectou o próprio Spotify Premium. Nenhuma rota mostra quem conectou, nem o
token de ninguém. Sem o Spotify configurado no site, `tocar` responde 503 `indisponivel`.

### Biblioteca (NPCs e monstros)

| Método | Caminho                                         | Permissão  | Corpo / observação                                                                                                 |
| ------ | ----------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------ |
| GET    | `/campanhas/:id/npcs?tipo=npc\|monster`         | ler        |                                                                                                                    |
| POST   | `/campanhas/:id/npcs`                           | biblioteca | NPC básico: `{ name, kind?, subtitle?, description?, visibility?, size?, mestre?: { notas?, segredos?, ficha? } }` |
| GET    | `/npcs/:id`                                     | ler        | `gm` (notas, segredos, ficha) só vem para mestres.                                                                 |
| PATCH  | `/npcs/:id`                                     | biblioteca | Os mesmos campos.                                                                                                  |
| DELETE | `/npcs/:id`                                     | biblioteca |                                                                                                                    |
| POST   | `/npcs/:id/liberar` e `/npcs/:id/ocultar`       | biblioteca |                                                                                                                    |
| GET    | `/campanhas/:id/npcs-ficha`                     | ler        | NPCs de ficha completa da campanha.                                                                                |
| POST   | `/campanhas/:id/npcs-ficha/:personagem/liberar` | biblioteca | Cria (ou reabre) o cartão público na Biblioteca; a ficha continua do mestre.                                       |

`mestre.ficha` é o bloco de estatísticas no formato do sistema da campanha, validado pelo mesmo
módulo da tela (leia um NPC criado pela tela para ver o formato). Número de regra vem só do livro.

**NPC de ficha completa:** crie com `POST /personagens` mandando `npcCampaignId` (como o assistente
faz pela Biblioteca) e depois libere com a rota acima.

### Organização da Biblioteca

Só o mestre. `grupo` junta NPCs, inimigos e itens na lista; `pasta` é da aba Personalizada e guarda qualquer coisa.
`dentro_de` é o id do grupo (ou pasta) principal em que este fica, um nível só; `null` tira de dentro.

| Método | Caminho                                   | Permissão  | Corpo / observação                                                                                |
| ------ | ----------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| GET    | `/campanhas/:id/pastas?tipo=grupo\|pasta` | ler        | Com o `conteudo` de cada uma.                                                                     |
| POST   | `/campanhas/:id/pastas`                   | biblioteca | `{ tipo: "grupo"\|"pasta", nome, ordem?, dentro_de? }`                                            |
| PATCH  | `/pastas/:id`                             | biblioteca | `{ nome?, ordem?, dentro_de? }`                                                                   |
| DELETE | `/pastas/:id`                             | biblioteca | Apaga só a pasta; o que estava nela continua na campanha.                                         |
| POST   | `/pastas/:id/conteudo`                    | biblioteca | Um de `npc_id`, `personagem_id`, `item_id`, `mapa_id`, `imagem`, ou anotação: `titulo`, `texto?`. |
| PATCH  | `/pastas-conteudo/:id`                    | biblioteca | `{ pasta_id?, titulo?, texto?, ordem? }` (`pasta_id` move)                                        |
| DELETE | `/pastas-conteudo/:id`                    | biblioteca | Tira da pasta.                                                                                    |
| PUT    | `/npcs/:id/estado`                        | biblioteca | Ficha básica: `{ tipo?: "npc"\|"monster", morto? }`                                               |
| PUT    | `/personagens/:id/npc`                    | biblioteca | Ficha completa: `{ tipo?: "npc"\|"monster", morto? }` (`monster` é inimigo)                       |

**NPC ↔ inimigo:** trocar `tipo` não recria a ficha. Grupo, retrato, morto, arquivado e liberação continuam como estavam.
O cartão público de uma ficha completa não troca sozinho: a API responde 422 e aponta `/personagens/:id/npc`.

### Pontos de Melhoria (Cyberpunk RED)

PM são os pontos que o mestre concede para melhorar perícias e papéis.

- `GET /personagens/{id}` inclui `sheet.improvementPoints` somente para o dono da ficha e o
  mestre autorizado. O dono também vê o saldo fora de campanha. Uma ficha compartilhada com
  um amigo ou aberta por outro jogador vem sem esse campo, mesmo quando o saldo é zero.
- As listas `GET /personagens` e `GET /campanhas/{id}/personagens` não incluem o saldo.
  Consulte o detalhe da ficha ou, como mestre, a lista de PM da campanha.
- Ao editar a ficha, omita `improvementPoints` para conservar o saldo. Para comprar um
  aumento, informe o saldo restante exato junto com a alteração e a versão da ficha.
  Uma cópia ou ficha nova começa com zero. Trocar de corpo e voltar conservam os PM atuais.

- `GET /campanhas/{id}/pm` exige a permissão `ler` e acesso de mestre. Devolve `personagens`
  com os saldos e `historico` com `personagem`, `pm`, `saldo`, `motivo` e `em`. Valores positivos
  são concessões. Valores negativos são gastos. O motivo do gasto identifica o aumento e os
  níveis anterior e novo. O saldo é o que restou depois da operação.
- `POST /campanhas/{id}/pm` exige `personagens` e acesso de mestre à campanha ativa. Recebe
  `motivo` e `ganhos`, uma lista de objetos com `personagem` (UUID) e `pm` (inteiro positivo).
  A concessão é atômica.
- Ao salvar a ficha com PM, suba um nível de uma perícia ou um posto de um papel por vez.
  Desconte exatamente 20 vezes o novo nível, 40 nas perícias de custo dobrado ou 60 vezes
  o novo posto. O banco confere o preço e registra o gasto na mesma transação.
- Fora de campanha, aumentos gratuitos ficam pendentes e impedem o vínculo. O dono pode
  desfazê-los na aba Evolução ou durante o vínculo. Desfazer mantém o saldo de PM.
- As RPCs internas `cp_ip_state(p_character_id)` e
  `cp_undo_ip(p_character_id, p_version, p_slot)` atendem ao site e ao app. A leitura devolve
  `balance` ao dono ou ao mestre autorizado e `null` aos demais. O mestre recebe somente o
  histórico da campanha atual.
  O dono vê também os gastos avulsos. O desfazer exige permissão de edição, ficha sem
  campanha e a versão lida. Use o `slot` devolvido pela consulta ou `*` para todas as
  pendências. A operação devolve a nova versão. Uma versão desatualizada falha com `40001`.
  As RPCs não devolvem a ficha nem os dados secretos do personagem.

### Sistemas NET (Cyberpunk RED, só o mestre)

Arquiteturas que o netrunner invade: andares em ordem, com ramos. A leitura pede `ler` e a escrita, `biblioteca`. Chave de jogador
recebe 403.

| Método e rota                                                                                                 | O que faz                                                   |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `GET /campanhas/{id}/sistemas`                                                                                | lista os sistemas da campanha                               |
| `GET /campanhas/{id}/sistemas/opcoes`                                                                         | tudo que pode entrar num andar, com a `chave` de cada opção |
| `POST /campanhas/{id}/sistemas`                                                                               | cria um sistema                                             |
| `GET`, `PATCH` e `DELETE /sistemas/{id}`                                                                      | lê, edita e apaga                                           |
| `POST /sistemas/{id}/andares`, `PATCH` e `DELETE /sistemas/{id}/andares/{andar}`                              | andares                                                     |
| `POST /sistemas/{id}/ramos`, `DELETE /sistemas/{id}/ramos/{ramo}`                                             | ramos                                                       |
| `POST /sistemas/{id}/andares/{andar}/componentes`, `PATCH` e `DELETE /sistemas/{id}/componentes/{componente}` | senha, arquivo, nó de controle, Black ICE e demônio         |

### Vídeos (cutscenes)

Só o mestre. Para dar play pela API, ponha o vídeo num quadro (ver "Vídeo" em Itens do quadro). MP4 (H.264) ou WebM, até 500 MB; 10 GB no total.

| Método | Caminho                 | Permissão | Corpo / observação                                                 |
| ------ | ----------------------- | --------- | ------------------------------------------------------------------ |
| GET    | `/campanhas/:id/videos` | ler       | Lista, `uso` (campanha, total, limite) e `limites`.                |
| POST   | `/campanhas/:id/videos` | sessoes   | `{ nome, tipo, tamanho, sessao_id? }` → `id` e `envio` (assinado). |
| POST   | `/videos/:id/concluir`  | sessoes   | `{ duracao?, miniatura? }`, depois do envio; confere o arquivo.    |
| PATCH  | `/videos/:id`           | sessoes   | `{ nome?, sessao_id? }`                                            |
| DELETE | `/videos/:id`           | sessoes   | Apaga o registro e o arquivo.                                      |

```bash
V=$(curl -s -X POST "$API/campanhas/$CAMP/videos" -H "$KEY" -H 'content-type: application/json' \
  -d "{\"nome\":\"Abertura\",\"tipo\":\"video/mp4\",\"tamanho\":$(stat -c %s abertura.mp4)}")
curl -s -X PUT "$(echo "$V" | jq -r .envio.url)" -H 'content-type: video/mp4' --data-binary @abertura.mp4
curl -s -X POST "$API/videos/$(echo "$V" | jq -r .id)/concluir" -H "$KEY" \
  -H 'content-type: application/json' -d '{"duracao":42}'
```

Sem o R2 ligado no ambiente, a resposta é `503 indisponivel`.

### Mapas

| Método | Caminho                     | Permissão | Corpo / observação                                                                                      |
| ------ | --------------------------- | --------- | ------------------------------------------------------------------------------------------------------- |
| GET    | `/campanhas/:id/mapas`      | ler       |                                                                                                         |
| GET    | `/sessoes/:id/mapas`        | ler       |                                                                                                         |
| POST   | `/sessoes/:id/mapas`        | mapas     | `{ name, showGrid, cols? (4–200, padrão 30), rows? (4–200, padrão 20) }`: `showGrid` é obrigatório      |
| GET    | `/mapas/:id`                | ler       | Com os tokens.                                                                                          |
| PATCH  | `/mapas/:id`                | mapas     | `{ name?, cols?, rows?, showGrid?, fogEnabled?, fogRevealed?, fogAutoReveal?, lineOfSight? }`           |
| DELETE | `/mapas/:id`                | mapas     |                                                                                                         |
| PUT    | `/campanhas/:id/mapa-ativo` | mapas     | `{ mapa_id: id \| null }` (o mapa que a mesa vê)                                                        |
| POST   | `/mapas/:id/tokens`         | mapas     | `{ kind: "character"\|"creature"\|"marker", characterId?, creatureId?, label, x, y, size?, isHidden? }` |
| PATCH  | `/tokens/:id`               | mapas     | `{ label?, x?, y?, size?, isHidden? }`                                                                  |
| DELETE | `/tokens/:id`               | mapas     |                                                                                                         |

**Névoa de guerra:** `fogEnabled` liga e desliga; `fogRevealed` é a lista de áreas reveladas, cada
uma `[x, y, largura, altura]` em quadrados, dentro do mapa. Tamanhos de token: `tiny`, `small`,
`medium`, `large`, `huge`, `gargantuan`.

### Personagens

| Método | Caminho                      | Permissão   | Corpo / observação                                                                            |
| ------ | ---------------------------- | ----------- | --------------------------------------------------------------------------------------------- |
| GET    | `/personagens`               | ler         | Os seus. Não traz a Humanidade nem a perda por implante.                                      |
| GET    | `/campanhas/:id/personagens` | ler         | Os que a tela mostra na campanha.                                                             |
| POST   | `/personagens`               | personagens | `{ sistema, ...o corpo do assistente daquele sistema }` (ver abaixo)                          |
| GET    | `/personagens/:id`           | ler         | Ficha completa, recursos, itens, poderes e magias (detalhe abaixo).                           |
| PATCH  | `/personagens/:id`           | personagens | `{ versao, nome?, ficha? }` (a parte da ficha que não vier fica como está; lista vazia limpa) |
| DELETE | `/personagens/:id`           | personagens | Só o dono.                                                                                    |
| POST   | `/personagens/:id/vincular`  | personagens | `{ campanha_id, respostas? }`: põe a ficha já criada na campanha                              |
| DELETE | `/personagens/:id/vincular`  | personagens | Tira a ficha da campanha (ela continua sua)                                                   |

**Criar:** o corpo é o mesmo que o assistente de criação do site manda, mais `sistema`; o servidor
repete toda a validação do assistente (regras, livros importados exigidos, perguntas do mestre).
Por exemplo, no Cyberpunk RED: `{ "sistema": "cyberpunk-red", "campaignId": null, "name": "...",
"sheet": { ... }, "answers": [] }`; no D&D 5e: `{ "sistema": "dnd5e", "campaignId": null, "draft":
{ ... }, "answers": [] }`. O jeito mais seguro de montar a ficha é ler um personagem do mesmo
sistema criado pela tela. Sem o livro importado (sistemas protegidos), a criação é recusada como na
tela.

**NPC ou inimigo acima dos limites (Cyberpunk RED):** com `npcCampaignId` de uma campanha sua, a criação
aceita STAT de 1 a 14, perícia e posto até 10, de uma vez. Mande `"npcKind": "monster"` para nascer como
inimigo. Sem `npcCampaignId`, valem os limites de personagem inicial.

**Cromo de ficha pronta (Cyberpunk RED, só o mestre):**

- `GET /personagens/:id` devolve, além da ficha e dos recursos:
  - `items`: `name`, `category`, `quantity`, `weight` (espaços no Tormenta20), `description`, `notes` e `isEquipped`;
  - `abilities` (habilidades e poderes) e `spells` (magias): `kind`, `name`, `source`, `description` e `data`. Engenhoca é uma
    habilidade com `data.gadget = { spell, cost, uses, limit }`;
  - `conditions`: condições ativas;
  - `calculated`, só no Tormenta20: `level`, `attributes`, `defense`, `defenseParts` (cada parcela com a origem),
    `armorProficiencies`, `conjuredMonster` (`defense` e `reflexes` do Conjurar Monstro, sempre os do personagem; só quando ele tem a magia), `gadgets` (engenhocas: `count`, `limit`, `parts` e o resumo de cada uma), `initiative`, `speed`, `spellDc`,
    `manaLimit`, `carryCapacity` (já com a mochila vestida) e `skills[]`, cada perícia com `total` e `parts[]` (de onde vem cada bônus). Bônus de situação,
    que a pessoa liga no próprio aparelho, não entram.
  - `PATCH` continua recebendo só `nome` e `ficha`.
- `POST /personagens/:id/cromo` com `{ "peca": "sandevistan", "detalhe"?, "dentro_de"?, "medica"?,
"cobrar"?, "confirmar"? }`. `peca` é a chave do livro; `detalhe`, o lado (`direito`, `esquerdo`, `par`);
  `dentro_de`, o `id` da peça que recebe a opção. Por padrão não cobra dinheiro. Peça repetida ou que levaria
  à ciberpsicose pede `"confirmar": true`.
- `DELETE /personagens/:id/cromo/:peca` com o `id` da peça instalada.

As duas devolvem `cromo`, `humanidade`, `stats` e `pv_maximo` já recalculados. Permissão `personagens`.

**Engenhocas (Tormenta20, dono ou mestre):**

- `GET /personagens/:id/engenhocas` (permissão `ler`) → `{ total, limite, limite_vem_de, engenhocas }`. O limite é a Inteligência,
  e Manutenção Eficiente soma 3. Cada engenhoca traz `id`, `nome`, `magia`, `custo`, `usos_hoje`, `limite_de_usos`, `descricao`,
  `resumo` e `texto_da_magia` (`null` sem o livro ou sem a permissão `livros`; os números do resumo vêm sempre).
- `resumo` é o que a ficha mostra, calculado na hora: `destaques` e `detalhes` (`{ nome, valor }`), `ordens` (`{ nome, custo, texto }`),
  `aviso` e `magia_conhecida`. No Conjurar Monstro vêm PV, Defesa e Reflexos iguais aos do inventor, deslocamento, dano e ordens.
- `POST` no mesmo caminho com `{ "nome", "magia", "custo"?, "limite_de_usos"?, "descricao"? }`. Sem `custo`, vale o do círculo da magia.
- `PATCH /personagens/:id/engenhocas/:engenhoca` com qualquer um desses campos e `usos_hoje`. O que não vier fica como está. Se a
  engenhoca mudou em outro lugar no meio, responde conflito e não grava. `DELETE` no mesmo caminho apaga.
- `descricao` é a mesma do site e do app, com quebras de linha, até 4.000 letras. Permissão `personagens` para gravar.

**Transferência de corpo (Cyberpunk RED, só o mestre):**

- `POST /personagens/:id/corpo` com `{ "corpo_id": "<ficha completa da Biblioteca>", "limite_extra"?: 0, "previa"?: false }`.
  Com `"previa": true`, só mostra como ficaria. `limite_extra` soma ao máximo de Humanidade.
- `GET /personagens/:id/corpo`: corpo atual, para quem lê a ficha; o histórico só vem para o mestre. `DELETE` no mesmo caminho desfaz a última.

**Veículos (Cyberpunk RED, dono ou mestre):**

- `GET /personagens/:id/veiculos` → `{ versao, dinheiro, veiculos }`. Cada veículo traz `id`, `chave`, `nome`, `apelido`,
  `custo`, `notas`, `imagem`, `placa`, `placas` (as que ele já teve) e `visual` (`cor`, `emblema`, `descaracterizado`).
- `POST /personagens/:id/veiculos` com `{ "chave": "<do livro>", "quartos"?, "notas"?, "cobrar"?: true }` compra pelo preço do livro, com
  o nome do modelo. Sem `chave`, `{ "nome", "notas"? }` cria um veículo da história. Os dois já saem com placa sorteada.
  Iate, Lancha com Cabine e Aerozep são vendidos por quarto: `quartos` diz quantos (até 20). Sem ele, vale o mínimo do livro
  (4, 2 e 2), e abaixo disso a resposta é `422`.
- `PATCH /personagens/:id/veiculos/:veiculo` com `{ "notas"?, "apelido"?, "visual"? }`. O que não vier fica como está, também
  dentro de `visual`. `DELETE` no mesmo caminho tira o veículo da ficha.
- `POST /personagens/:id/veiculos/:veiculo/transferir` com `{ "para": "<ficha>" }`, sem mexer em dinheiro. O jogador passa
  só o dele, para alguém do grupo; NPC, só o mestre. O veículo ganha outro `id` e leva foto, placa, histórico, apelido e
  visual.
- Foto: `POST /imagens` com `uso: "veiculo"`, `id` da ficha e `veiculo`.

**Nome fixo:** o nome é o do modelo. Mandar `nome` no `PATCH`, ou junto com `chave` no `POST`, responde `422` no campo `nome`.
Para dar um nome próprio ao veículo, use `apelido` (até 60 letras).

**Visual:** só aparência, nunca muda número, combate nem movimento. `cor` é `"#rrggbb"`, ou `""` para a de fábrica.
`emblema` é `""` ou um destes: `arasaka`, `militech`, `kang-tao`, `biotechnica`, `petrochem`, `zetatech`, `trauma-team`, `ncpd`,
`maelstrom`, `tyger-claws`, `valentinos`, `nomades`. `descaracterizado: true` esconde a marca, por exemplo antes de um leilão: a `cor` escolhida continua, e sem ela o veículo fica cinza.

```json
{ "apelido": "Fantasma", "visual": { "cor": "#101014", "emblema": "arasaka" } }
```

**Placa:** três letras, hífen e quatro números. Não muda ao recarregar, personalizar ou passar adiante. Só a troca muda:

- `GET /personagens/:id/veiculos/:veiculo/placa` (permissão `ler`) → placa atual, histórico, dinheiro da ficha e
  `custo_da_troca`.
- `POST` no mesmo caminho, com o corpo vazio (permissão `personagens`), cobra o custo, sorteia outra e guarda a antiga:

```json
{
  "placa_anterior": "NOA-0942",
  "versao": 5,
  "dinheiro": 50,
  "veiculo_id": "…",
  "nome": "Superbike",
  "placa": "KRK-8640",
  "placas": [{ "placa": "NOA-0942", "trocada_em": "2026-12-23T07:19:35.377Z", "custo": 100 }],
  "custo_da_troca": 100
}
```

- Sem dinheiro: `422` e nada muda. Ficha alterada por outra pessoa no meio: `409`, sem cobrar; leia de novo e repita.
- A placa não se escolhe: `placa` no corpo da troca ou do `PATCH` responde `422`.
- Mande `Idempotency-Key` na troca: repetir a chamada com a mesma chave devolve a mesma resposta, sem cobrar de novo. Se a primeira terminou em erro ou sem resposta, leia `placa` e `dinheiro` antes de repetir.

**Ao regravar a ficha inteira** (`PATCH /personagens/:id`), o campo de um veículo que não vier (`nickname`, `look`, `notes`,
`image`…) fica como estava, e mandá-lo vazio o limpa. Em veículo que já está na ficha, `name`, `plate` e `plates` são ignorados:
o nome é o do modelo e a placa só muda pela troca. Tirar o veículo da lista o remove.

**Pedaço da ficha:** desde 2026-12-31, mandar só parte da `ficha` não apaga o resto. Dentro de cada lista (`weapons`, `inventory`…), mande a
lista inteira.

**Resposta de salvar:** `PATCH /personagens/:id` devolve `{ id, resultado: { version, updatedAt } }`. Para
ler a ficha como ficou, use `GET`.

**Vincular personagem já criado:** é o mesmo caminho do botão "Vincular" em Grupo → "Adicionar
personagem existente". `POST /personagens/:id/vincular` com `{ "campanha_id": "...", "respostas":
[{ "pergunta": "...", "resposta": "..." }] }` (as respostas só quando o mestre fez perguntas de
criação; a pergunta tem de ser a mesma da campanha). Regras, iguais às da tela:

- só o **dono** da ficha vincula ou desvincula; a ficha de outra pessoa responde `404 nao_encontrado`;
- só quem **joga** na campanha vincula: o mestre recebe `403 sem_permissao` (ele conduz pelos NPCs);
- a campanha tem de estar ativa e ser do mesmo sistema da ficha (`422 validacao`);
- um personagem seu por campanha: se já houver outro, `409 conflito` (desvincule o outro antes);
- perguntas do mestre sem resposta ou regras de criação da campanha não cumpridas: `422 validacao`,
  com o que falta escrito na mensagem;
- se a ficha estava em outra campanha, ela sai de lá; vincular de novo à mesma campanha responde
  `200` sem mudar nada.

A resposta é `{ id, nome, campanha_id }` (`campanha_id: null` depois de desvincular). A auditoria
registra `personagem.vincular` e `personagem.desvincular`.

**Humanidade do Cyberpunk:** a chave de um **jogador** nunca devolve o número, nem do próprio
personagem: saem da resposta `humanity` (atual, histórico) e a perda de cada peça
(`humanityLost`). No lugar vêm `emp_atual` e `como_voce_se_sente`, a mesma frase da tela. Ao salvar a
ficha pela chave (`PATCH`), o que o jogador mandar nesses campos é ignorado e o valor guardado fica
como estava. O **mestre** da campanha continua vendo tudo pela chave dele.

**Edinhos (Cyberpunk RED).** `GET /personagens/{id}/edinhos` devolve `saldo` e `historico`. `POST /personagens/{id}/edinhos` recebe
`{ "valor": -120, "descricao": "Aluguel" }`: positivo entra, negativo sai, e a descrição é obrigatória. O saldo só fica negativo com
`"permitir_divida": true`.

### Anotações e revelações

`visibility` é `author` (padrão, só quem escreveu lê) ou `gm` (lore e segredos: só os mestres; jogador recebe 403 ao
tentar criar e nunca vê o título).

| Método | Caminho                                               | Permissão | Corpo / observação                                                             |
| ------ | ----------------------------------------------------- | --------- | ------------------------------------------------------------------------------ |
| GET    | `/campanhas/:id/anotacoes`                            | ler       | Com o `selo` de privacidade.                                                   |
| POST   | `/campanhas/:id/anotacoes`                            | campanhas | `{ title, body?, isPinned?, visibility? }`                                     |
| PATCH  | `/anotacoes/:id`                                      | campanhas | `{ versao, title?, body?, isPinned?, visibility? }`                            |
| DELETE | `/anotacoes/:id`                                      | campanhas |                                                                                |
| GET    | `/campanhas/:id/revelacoes`                           | ler       |                                                                                |
| POST   | `/campanhas/:id/revelacoes`                           | sessoes   | `{ title, body?, audience?: "all"\|"characters", characterIds?, isRevealed? }` |
| PATCH  | `/revelacoes/:id`                                     | sessoes   | Os mesmos campos.                                                              |
| POST   | `/revelacoes/:id/revelar` e `/revelacoes/:id/ocultar` | sessoes   | Revelar e ocultar de novo, como na tela.                                       |
| GET    | `/revelacoes/:id/pdf`                                 | ler       | Endereço temporário do PDF, para quem pode ler a revelação.                    |
| DELETE | `/revelacoes/:id`                                     | sessoes   |                                                                                |

As anotações do Codexveil são **individuais**: só quem escreveu lê (`selo: "Só você"`). O banco
recusa anotação "só mestre" ou "compartilhada", e a API segue a tela. As revelações são os anexos
que o mestre prepara (a tela fica em Sessão → Revelações e anexos).

### Mesa do mestre: combate

Só o mestre altera o combate: jogador recebe `403 sem_permissao` (ou `404` num participante que ele
não edita). Sem combate aberto, os comandos respondem `409 conflito`. Quase todas as respostas trazem
o combate inteiro (`encontro`: rodada, `vez_de` e `participantes` na ordem).

| Método | Caminho                                     | Permissão | Corpo / observação                                                                                             |
| ------ | ------------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------- |
| GET    | `/sessoes/:id/combate`                      | ler       | Combate aberto, ou `{ "encontro": null }`.                                                                     |
| POST   | `/sessoes/:id/combate`                      | sessoes   | Prepara: `{ modo?, ordem?, nome?, incluir_grupo? (padrão true), incluir_cena? }`. Já havendo um aberto: 409.   |
| PATCH  | `/sessoes/:id/combate`                      | sessoes   | `{ modo?, ordem?, nome?, participantes?: [ids na nova ordem] }`                                                |
| POST   | `/sessoes/:id/combate/participantes`        | sessoes   | Um de `personagem_id`, `npc_id`, `token_id` ou `nome` (avulso, com `pv_max?`), mais `iniciativa?` e `oculto?`. |
| PATCH  | `/participantes/:id`                        | sessoes   | `{ iniciativa?, oculto?, derrotado? }`: mudar a iniciativa reordena.                                           |
| DELETE | `/participantes/:id`                        | sessoes   | Tira do combate.                                                                                               |
| POST   | `/sessoes/:id/combate/comecar`              | sessoes   | Começa pela maior iniciativa.                                                                                  |
| POST   | `/sessoes/:id/combate/proximo` · `anterior` | sessoes   | Passa ou volta o turno; no fim da lista, a rodada muda.                                                        |
| POST   | `/participantes/:id/pv`                     | sessoes   | `{ operacao: "dano"\|"cura", valor }`, com o mesmo cálculo da tela.                                            |
| POST   | `/sessoes/:id/combate/encerrar`             | sessoes   | Encerra.                                                                                                       |

`modo`: `combat`, `exploration`, `investigation`, `social`. `ordem`: `initiative` ou `manual`. Nas
criações, mande `Idempotency-Key` para poder repetir sem duplicar.

```bash
COMBATE="$API/sessoes/$SESS/combate"
curl -s -X POST "$COMBATE" -H "$KEY" -H 'content-type: application/json' \
  -H 'Idempotency-Key: luta-1' -d '{"nome":"Emboscada","incluir_cena":false}'
CHEFE=$(curl -s -X POST "$COMBATE/participantes" -H "$KEY" -H 'content-type: application/json' \
  -d "{\"npc_id\":\"$NPC\",\"iniciativa\":18}" | jq -r '.encontro.participantes[] | select(.nome=="Velha do farol") | .id')
curl -s -X POST "$COMBATE/participantes" -H "$KEY" -H 'content-type: application/json' \
  -d '{"nome":"Capanga","pv_max":20,"iniciativa":5}'
curl -s -X POST "$COMBATE/comecar" -H "$KEY"
curl -s -X POST "$API/participantes/$CHEFE/pv" -H "$KEY" -H 'content-type: application/json' \
  -d '{"operacao":"dano","valor":7}'
curl -s -X POST "$COMBATE/proximo" -H "$KEY"
curl -s -X POST "$COMBATE/encerrar" -H "$KEY"
```

### Transcrição da sessão

`GET /sessoes/:id/transcricao` (permissão `ler`) devolve as falas da call ligada à sessão, em ordem,
com `quem`, `papel` (`mestre` ou `jogador`), `personagem_id`, `texto`, `inicio` e `fim`. É a mesma
regra da tela dos Melhores Momentos: **só o mestre** lê; jogador recebe `403 sem_permissao`. O campo
`situacao` diz o que houve:

- `disponivel`: as falas estão em `itens` (paginadas);
- `sem_transcricao`: nenhuma call ligada à sessão gravou falas;
- `apagada`: as falas já saíram do banco (24 h após o fim da call).

## 8. Imagens

`POST /imagens` (permissão `imagens`) envia um arquivo de até **2 MB**, em PNG, JPEG ou WebP (os
mesmos limites da tela), de um destes jeitos:

- arquivo puro: `content-type: image/png`, com `?uso=…&id=…` na URL;
- JSON: `{ "uso": "...", "id": "...", "arquivo": "<base64>" }`.

| `uso`                            | `id`       | O que acontece                                                        |
| -------------------------------- | ---------- | --------------------------------------------------------------------- |
| `capa_campanha`                  | campanha   | Vira a capa da campanha.                                              |
| `capa_sessao`                    | sessão     | Vira a capa da sessão.                                                |
| `npc`                            | NPC        | Vira a imagem do NPC ou inimigo.                                      |
| `personagem`, `token_personagem` | personagem | Vira o retrato ou o token do personagem.                              |
| `veiculo`                        | personagem | Vira a foto do veículo `veiculo` (id) da ficha.                       |
| `mapa`                           | mapa       | Vira o fundo do mapa.                                                 |
| `token_mapa`                     | token      | Vira a imagem do token no mapa.                                       |
| `revelacao`                      | revelação  | Vira a imagem da revelação.                                           |
| `quadro`, `roteiro`              | sessão     | Só devolve o caminho: use-o num item `image` do quadro ou do roteiro. |

Quando a imagem já vai para o lugar, a chave também precisa da permissão daquilo que muda (por exemplo
`biblioteca` para NPC, `mapas` para mapa).

A resposta é `{ caminho, url, url_vale_segundos, tipo, bytes, aplicada }`. A `url` é temporária; para
outra, `GET /imagens?caminho=…` (permissão `ler`), que só responde a quem a tela mostraria: a imagem
de um NPC escondido é `404` para o jogador. Arquivo grande demais ou de outro tipo é recusado com
`422 validacao`.

```bash
curl -s -X POST "$API/imagens?uso=npc&id=$NPC" -H "$KEY" -H 'content-type: image/png' \
  --data-binary @velha.png
FUNDO=$(curl -s -X POST "$API/imagens?uso=mapa&id=$MAPA" -H "$KEY" -H 'content-type: image/webp' \
  --data-binary @praia.webp | jq -r .caminho)
```

## 9. Exemplo: montar uma campanha do zero

```bash
API=https://<site>/api/v1
KEY="Authorization: Bearer $CODEXVEIL_KEY"   # a chave fica numa variável, nunca no histórico

curl -s "$API/whoami" -H "$KEY"

CAMP=$(curl -s -X POST "$API/campanhas" -H "$KEY" -H 'content-type: application/json' \
  -H 'Idempotency-Key: campanha-ilha-1' \
  -d '{"name":"A Ilha","systemId":"dnd5e","description":"Uma ilha que some na maré."}' | jq -r .id)

curl -s -X POST "$API/campanhas/$CAMP/convites" -H "$KEY" -H 'content-type: application/json' \
  -d '{"expiresInDays":7,"maxUses":5}'                                  # → link do convite

SESS=$(curl -s -X POST "$API/campanhas/$CAMP/sessoes" -H "$KEY" -H 'content-type: application/json' \
  -d '{"title":"Sessão 1: o naufrágio"}' | jq -r .id)

BLOCO=$(curl -s -X POST "$API/sessoes/$SESS/roteiro" -H "$KEY" -H 'content-type: application/json' \
  -d '{"content":{"type":"paragraph","data":{"text":"A areia está quente."}},"revealable":true}' | jq -r .id)

NPC=$(curl -s -X POST "$API/campanhas/$CAMP/npcs" -H "$KEY" -H 'content-type: application/json' \
  -d '{"name":"Velha do farol","mestre":{"segredos":"Foi ela que apagou a luz."}}' | jq -r .id)

MAPA=$(curl -s -X POST "$API/sessoes/$SESS/mapas" -H "$KEY" -H 'content-type: application/json' \
  -d '{"name":"Praia","cols":20,"rows":15}' | jq -r .id)
curl -s -X POST "$API/mapas/$MAPA/tokens" -H "$KEY" -H 'content-type: application/json' \
  -d "{\"kind\":\"creature\",\"creatureId\":\"$NPC\",\"label\":\"Velha\",\"x\":3,\"y\":4}"
curl -s -X PATCH "$API/mapas/$MAPA" -H "$KEY" -H 'content-type: application/json' \
  -d '{"fogEnabled":true,"fogRevealed":[[0,0,6,6]]}'
curl -s -X PUT "$API/campanhas/$CAMP/mapa-ativo" -H "$KEY" -H 'content-type: application/json' \
  -d "{\"mapa_id\":\"$MAPA\"}"

curl -s -X POST "$API/sessoes/$SESS/liberar" -H "$KEY" -H 'content-type: application/json' \
  -d "{\"blocos\":[\"$BLOCO\"]}"
```

## 10. Como funciona por dentro (para quem mantém o Codexveil)

- O site recebe a chave e chama `api_key_begin(chave, ip)` no banco. O banco confere o hash, conta o
  limite, atualiza o último uso e devolve um **bilhete** aleatório que vale 2 minutos (guardado só
  como hash, em `private.api_tickets`).
- As consultas seguintes vão ao PostgREST com o cabeçalho `x-codexveil-ticket`. O gancho
  `public.api_pre_request` (`pgrst.db_pre_request` do papel `authenticator`) valida o bilhete,
  confere a permissão da chave para a tabela ou função e o método (`api_scope_for`), e troca a
  requisição para o papel `authenticated` com o `sub` do dono. Daí em diante vale o RLS de sempre.
- Requisição sem o cabeçalho passa direto pelo gancho: o resto do Codexveil não muda.
- **Imagens:** o Storage não passa pelo gancho. A API pede ao banco uma **licença por arquivo** (com o
  bilhete), que confere se o dono pode gravar ou ler aquele caminho; a requisição ao Storage leva o
  bilhete e as políticas aceitam só o arquivo licenciado. Ver [`SECURITY.md`](SECURITY.md).
- O site usa só a chave publicável do Supabase; nenhuma chave secreta entra no site.
- Código: `apps/web/src/lib/api/` (rotas, erros, autenticação), `apps/web/src/app/api/v1/[...rota]`,
  `packages/database/src/queries/api-keys.ts`, tela em `apps/web/src/app/(app)/perfil/muse`.
- Esquema OpenAPI: não gerado nesta versão; este documento e a tabela de rotas em
  `apps/web/src/lib/api/routes.ts` são a referência (decisão registrada em `PROGRESS.md`).
