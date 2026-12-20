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

| Permissão     | O Muse pode                                                                                   | O Muse não pode                           |
| ------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `ler`         | Ver campanhas, sessões, biblioteca, mapas, personagens e as suas anotações (sempre incluída). | Ver o que você não vê na tela.            |
| `campanhas`   | Criar, editar e apagar campanhas; criar e revogar convites; mexer nas suas anotações.         | Agir como mestre onde você é jogador.     |
| `sessoes`     | Sessões, roteiro em blocos, quadros, revelações, liberar e ocultar trechos.                   | Liberar trecho não marcado sem confirmar. |
| `biblioteca`  | NPCs e monstros: criar, editar, apagar, liberar, ocultar; liberar NPC de ficha completa.      | Mostrar o segredo do mestre a jogadores.  |
| `mapas`       | Mapas, grade, tokens, névoa de guerra e mapa ativo.                                           | Mexer em mapa onde a tela não deixa.      |
| `personagens` | Criar ficha completa (mesma validação do assistente), editar e apagar os seus personagens.    | Criar personagem para outra conta.        |
| `imagens`     | Reservada: o envio de imagens pela API ainda não existe (ver §8).                             | —                                         |

Papel na campanha vale como na tela: onde o dono da chave é **jogador**, a chave age como jogador
(não libera conteúdo, não vê roteiro só do mestre nem segredo do mestre, não vê a Humanidade dos
outros); onde é **mestre**, age como mestre.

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

| Método | Caminho                      | Permissão | Corpo / observação                                                               |
| ------ | ---------------------------- | --------- | -------------------------------------------------------------------------------- |
| GET    | `/campanhas/:id/sessoes`     | ler       |                                                                                  |
| POST   | `/campanhas/:id/sessoes`     | sessoes   | `{ title, scheduledAt?, isPublished?, mode?, physicalDice? }`                    |
| GET    | `/sessoes/:id`               | ler       |                                                                                  |
| PATCH  | `/sessoes/:id`               | sessoes   | `{ versao, title?, scheduledAt?, isPublished?, mode?, physicalDice?, recap? }`   |
| DELETE | `/sessoes/:id`               | sessoes   |                                                                                  |
| GET    | `/sessoes/:id/roteiro`       | ler       | Blocos na ordem. Jogador só recebe os liberados.                                 |
| POST   | `/sessoes/:id/roteiro`       | sessoes   | `{ content, visibility?: "gm"\|"members", revealable?, position? }` (ver abaixo) |
| PATCH  | `/roteiro/:id`               | sessoes   | `{ content?, visibility?, revealable?, position?, confirmar_nao_marcados? }`     |
| DELETE | `/roteiro/:id`               | sessoes   |                                                                                  |
| PUT    | `/sessoes/:id/roteiro/ordem` | sessoes   | `{ ids: [todos os blocos, na nova ordem] }`                                      |
| POST   | `/sessoes/:id/liberar`       | sessoes   | `{ blocos: [ids], confirmar_nao_marcados? }` (em lote ou um só)                  |
| POST   | `/sessoes/:id/ocultar`       | sessoes   | `{ blocos: [ids] }`                                                              |
| GET    | `/sessoes/:id/quadros`       | ler       |                                                                                  |
| POST   | `/sessoes/:id/quadros`       | sessoes   | `{ titulo, itens? }`                                                             |
| GET    | `/quadros/:id`               | ler       |                                                                                  |
| PUT    | `/quadros/:id`               | sessoes   | `{ versao, titulo?, itens? }` (a lista inteira)                                  |
| DELETE | `/quadros/:id`               | sessoes   |                                                                                  |

**Blocos do roteiro** (`content`), os mesmos da tela: `paragraph`, `heading`, `subheading`,
`callout`, `gm_note`, `image`, `divider`, `list`, `checklist`, `npc_ref`, `monster_ref`,
`character_ref`, `content_ref`, `check`. Exemplo: `{ "type": "paragraph", "data": { "text": "..." } }`.
`visibility: "gm"` é "só mestre"; `"members"` é "para jogadores". `gm_note` nunca vai para jogadores.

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
  { "id": "d", "type": "arrow", "from": "a", "to": "b" }
]
```

Cores: `amber`, `violet`, `sky`, `emerald`, `rose`, `slate`. Tamanho mínimo 60. Itens `image` usam
um caminho de imagem já enviado pela tela. Item fora do formato é recusado (422, `campo: itens.N`).
O quadro é do mestre: a tela não libera itens do quadro para os jogadores, e a API também não.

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

### Mapas

| Método | Caminho                     | Permissão | Corpo / observação                                                                                      |
| ------ | --------------------------- | --------- | ------------------------------------------------------------------------------------------------------- |
| GET    | `/campanhas/:id/mapas`      | ler       |                                                                                                         |
| GET    | `/sessoes/:id/mapas`        | ler       |                                                                                                         |
| POST   | `/sessoes/:id/mapas`        | mapas     | `{ name, cols? (4–200, padrão 30), rows? (4–200, padrão 20) }`                                          |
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

| Método | Caminho                      | Permissão   | Corpo / observação                                                   |
| ------ | ---------------------------- | ----------- | -------------------------------------------------------------------- |
| GET    | `/personagens`               | ler         | Os seus.                                                             |
| GET    | `/campanhas/:id/personagens` | ler         | Os que a tela mostra na campanha.                                    |
| POST   | `/personagens`               | personagens | `{ sistema, ...o corpo do assistente daquele sistema }` (ver abaixo) |
| GET    | `/personagens/:id`           | ler         | Ficha completa e recursos (PV etc.).                                 |
| PATCH  | `/personagens/:id`           | personagens | `{ versao, nome?, ficha? }` (a ficha inteira, validada pelo sistema) |
| DELETE | `/personagens/:id`           | personagens | Só o dono.                                                           |

**Criar:** o corpo é o mesmo que o assistente de criação do site manda, mais `sistema`; o servidor
repete toda a validação do assistente (regras, livros importados exigidos, perguntas do mestre).
Por exemplo, no Cyberpunk RED: `{ "sistema": "cyberpunk-red", "campaignId": null, "name": "...",
"sheet": { ... }, "answers": [] }`; no D&D 5e: `{ "sistema": "dnd5e", "campaignId": null, "draft":
{ ... }, "answers": [] }`. O jeito mais seguro de montar a ficha é ler um personagem do mesmo
sistema criado pela tela. Sem o livro importado (sistemas protegidos), a criação é recusada como na
tela.

**Ficha lida pelo dono:** `GET /personagens/:id` devolve a ficha inteira guardada, inclusive números
que a tela esconde do jogador (por exemplo a Humanidade do Cyberpunk), porque a chave é do dono. Um
jogador lendo pela chave a ficha **de outro** recebe só o que a tela mostraria.

### Anotações e revelações

| Método | Caminho                                               | Permissão | Corpo / observação                                                             |
| ------ | ----------------------------------------------------- | --------- | ------------------------------------------------------------------------------ |
| GET    | `/campanhas/:id/anotacoes`                            | ler       | Com o `selo` de privacidade.                                                   |
| POST   | `/campanhas/:id/anotacoes`                            | campanhas | `{ title, body?, isPinned? }`                                                  |
| PATCH  | `/anotacoes/:id`                                      | campanhas | `{ versao, title?, body?, isPinned? }`                                         |
| DELETE | `/anotacoes/:id`                                      | campanhas |                                                                                |
| GET    | `/campanhas/:id/revelacoes`                           | ler       |                                                                                |
| POST   | `/campanhas/:id/revelacoes`                           | sessoes   | `{ title, body?, audience?: "all"\|"characters", characterIds?, isRevealed? }` |
| PATCH  | `/revelacoes/:id`                                     | sessoes   | Os mesmos campos.                                                              |
| POST   | `/revelacoes/:id/revelar` e `/revelacoes/:id/ocultar` | sessoes   | Revelar e ocultar de novo, como na tela.                                       |
| DELETE | `/revelacoes/:id`                                     | sessoes   |                                                                                |

As anotações do Codexveil são **individuais**: só quem escreveu lê (`selo: "Só você"`). O banco
recusa anotação "só mestre" ou "compartilhada", e a API segue a tela. As revelações são os anexos
que o mestre prepara (a tela fica em Sessão → Revelações e anexos).

### Mesa do mestre

| Método | Caminho                | Permissão | O que faz                                                            |
| ------ | ---------------------- | --------- | -------------------------------------------------------------------- |
| GET    | `/sessoes/:id/combate` | ler       | Encontro aberto: rodada, turno, ordem de iniciativa e participantes. |

Montar combate, passar turno, aplicar dano e encerrar pela API ficaram para depois (ver
[`PENDENCIAS.md`](PENDENCIAS.md)).

## 8. Imagens

`POST /imagens` responde 501 `indisponivel`. Enviar arquivo exige gravar no armazenamento como o
dono, e o armazenamento do Supabase só aceita o login da própria pessoa: a API do Muse não tem esse
login e o site não guarda a chave secreta do Supabase. Por enquanto, capas, retratos, tokens, fundos
de mapa e imagens de quadro e NPC são enviados pela tela. Ver [`PENDENCIAS.md`](PENDENCIAS.md).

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
- O site usa só a chave publicável do Supabase; nenhuma chave secreta entra no site.
- Código: `apps/web/src/lib/api/` (rotas, erros, autenticação), `apps/web/src/app/api/v1/[...rota]`,
  `packages/database/src/queries/api-keys.ts`, tela em `apps/web/src/app/(app)/perfil/muse`.
- Esquema OpenAPI: não gerado nesta versão; este documento e a tabela de rotas em
  `apps/web/src/lib/api/routes.ts` são a referência (decisão registrada em `PROGRESS.md`).
