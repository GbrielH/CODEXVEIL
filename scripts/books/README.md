# Extração dos livros do usuário (pacotes de livro)

Estes scripts geram, a partir dos PDFs que o responsável **possui**, os pacotes `.json`
(formato `codexveil.dnd5e.book`, validado por `parseBookPack` em
`packages/rpg-systems/src/dnd5e/books/pack.ts`) que ele importa em **Meus livros** no site.

**Nunca versione PDFs, textos extraídos ou pacotes gerados.** Só a lógica de leitura fica no
repositório. Gere tudo numa pasta fora do projeto (por exemplo, `Documents/Codexveil/livros`).

## Pré-requisitos

- Python 3.12+ com PyMuPDF numa venv fora do repositório:
  `python -m venv C:\caminho\venv` e `C:\caminho\venv\Scripts\python -m pip install pymupdf`.
- PDFs em `C:\Users\<você>\Downloads\D&D livros\` (Tasha, Xanathar, Manual de Monstros,
  Monstros do Multiverso, Livro de Magias e `D&D.pdf`, o Livro do Jogador 2014 escaneado).

## Etapas

1. **Layout dos PDFs com texto** (linhas com página, coluna, posição, fonte e negrito):
   `venv\Scripts\python -I scripts/books/layout.py "<pdf>" "<saída>/layout/<NOME>.jsonl"`
   para `CALDEIRÃO DE TASHA`, `XANATAR`, `MANUAL DE MONSTROS`, `MONSTROS DO MULTIVERSO` e
   `LIVRO DE MAGIAS` (use o nome do PDF sem extensão).
2. **Livro do Jogador (`D&D.pdf`, texto desenhado como curvas):** renderizar as páginas em PNG a
   200 dpi com PyMuPDF (`page.get_pixmap(dpi=200).save("pNNN.png")`), rodar o OCR do Windows
   (`scripts/books/ocr.ps1 <pngs> <ocr>`) e converter:
   `python -I scripts/books/ocr_to_layout.py <ocr> "<saída>/layout/LIVRO DO JOGADOR.jsonl"`.
3. **Estilos de um livro** (para descobrir tamanhos de título): `python -X utf8 scripts/books/styles.py <jsonl>`.
4. **Monstros:** `python -X utf8 scripts/books/run_monsters.py <saída>/layout <saída> [pasta dos PDFs]`.
   Com a pasta dos PDFs, atributos ilegíveis são lidos por OCR (`ocr_abilities.py`). Correções
   conferidas à mão ficam em `<saída>/correcoes.json` (fora do Git). Resultado em 2026-10-19:
   Manual de Monstros 428 blocos, Monstros do Multiverso 261.
5. **Texto corrido** (`sections.py`): `build(rows, classify, exclude=...)` monta capítulos e seções;
   `classify` é por livro (tamanho e fonte dos títulos). Os blocos de monstro já extraídos são
   excluídos pelas linhas em `m['_rows']` (devolvidas por `monsters.parse`).

6. **Raças** (`species.py`): `parse(rows, primeira_página, última_página)`; no Multiverso, 7 a 37.
7. **Pacotes:** `python -X utf8 scripts/books/build_pack.py <saída>/layout <saída> [pasta dos PDFs]`
   gera `<saída>/mm-2014.book.json` e `<saída>/mpmm.book.json` (monstros, raças e texto), prontos
   para importar em Meus livros.

8. **Livros de personagem** (mesmo comando): `phb-2014` (magias do compêndio com fonte "Livro do
   Jogador" + raças, antecedentes e talentos do OCR em `layout/LIVRO DO JOGADOR.jsonl`), `xgte`
   (subclasses e talentos por OCR, magias casadas com o compêndio) e `tcoe` (Artífice, subclasses,
   magias, talentos e itens). Scripts: `spells.py`, `subclasses.py`, `feats_items.py`,
   `backgrounds.py`, `races_ocr.py`. O id do pacote é o do livro oficial: é ele que a campanha marca.

9. **Tormenta20** (`T20.pdf`, texto selecionável): `layout.py` → `layout/T20.jsonl`, depois
   `python -X utf8 scripts/books/t20.py <saída>/layout/T20.jsonl <saída>/out/t20.json` e
   `python -X utf8 scripts/books/t20_pack.py <saída>/out/t20.json <saída>/out/t20-jda.book.json`.
   O pacote (`codexveil.tormenta20.book`) é importado em Meus livros como os de D&D.

10. **Ameaças de Arton** (`AMEAÇAS DE ARTON.pdf`): `layout.py` → `layout/AMEACAS.jsonl`, depois
    `python -X utf8 scripts/books/t20_ameacas.py <saída>/layout/AMEACAS.jsonl <saída>/out/t20-ameacas.book.json "<pdfs>/AMEAÇAS DE ARTON.pdf"`
    (com o PDF, os quadros de habilidades de raça são lidos pelo retângulo desenhado, inteiros)
    (id `t20-ameacas`; livro inteiro em 2026-11-03: 429 ameaças, 74 equipamentos — armas, armaduras, itens gerais, melhorias e materiais —, 8 itens mágicos/artefatos, 7 magias, 29 raças jogáveis e 299 seções de texto por capítulo).

11. **Triangle Agency** (`Triangle Agency.pdf`): o extrator preserva o livro inteiro página a
    página e cria índices próprios para ARC, Requisições e Documentos com Bloqueio Lúdico. Use o
    Python da venv com PyMuPDF:
    `python -X utf8 -I scripts/books/triangle_agency.py "<pdf>" <saída>/triangle-agency.book.json`.
    O pacote (`codexveil.triangle-agency.book`) fica fora do Git e é importado em **Meus livros**.

12. **Cyberpunk RED** (`Cyberpunk-red.pdf`, texto selecionável): também com o Python da venv com PyMuPDF:
    `python -X utf8 -I scripts/books/cyberpunk_red.py "<pdf>" <saída>/cyberpunk-red.book.json`.
    O script lê as tabelas pela página e pela posição das colunas, então só serve para esse PDF (458
    páginas). Resultado esperado: 945 entradas. O pacote (`codexveil.cyberpunk-red.book`) fica fora do Git
    e é importado em **Meus livros**. Regras e limites em [`docs/CYBERPUNK_RED.md`](../../docs/CYBERPUNK_RED.md).

Veja o andamento e o que falta em `docs/PROXIMOS_PASSOS.md` ("Continuidade").

## Importar na conta do responsável (sem passar pelo site)

`scripts/books/import_books.mjs` faz o mesmo que "Meus livros": apaga a versão anterior do livro,
envia o conteúdo em lotes e chama `finish_book_import` (que deduplica). A chave administrativa só
abre uma sessão da própria conta (link mágico verificado no script, sem e-mail); o envio roda com
essa sessão, sob o RLS. As chaves vêm da CLI do Supabase em variáveis de ambiente e nunca vão para
arquivos:

```bash
KEYS=$(npx supabase projects api-keys --project-ref ityfhobhpjzhlkgvjhfb -o json)
export SUPABASE_URL=https://ityfhobhpjzhlkgvjhfb.supabase.co
export SERVICE_KEY=$(node -e "process.stdout.write(JSON.parse(process.argv[1]).find(k=>k.name==='service_role').api_key)" "$KEYS")
export ANON_KEY=$(node -e "process.stdout.write(JSON.parse(process.argv[1]).find(k=>k.name==='anon').api_key)" "$KEYS")
node scripts/books/import_books.mjs <email> <pasta out> phb-2014.book.json xgte.book.json …
```

O script também guarda o arquivo original na área privada da conta.

## Corrigir um livro que outras pessoas já importaram

`patch.mjs` gera uma errata só com dados (números e valores curtos), sem texto do livro. Trabalhe
numa pasta fora do repositório e guarde sempre o pacote anterior:

```bash
node scripts/books/patch.mjs diff antigo.book.json novo.book.json > errata.json
node scripts/books/patch.mjs check errata.json antigo.book.json
# Altera produção: corrige os livros já importados (chaves como na seção anterior).
node scripts/books/patch.mjs publish errata.json antigo.book.json "Corrige a vida de duas ameaças."
```

Revise `errata.json` antes de publicar e apague o que parecer trecho do livro. O `diff` avisa quantas
mudanças ficaram de fora (texto, listas grandes e entradas novas): essas vão pela edição, abaixo. O
limite é de 500 correções por errata. Uma errata publicada não é editada; corrija com outra.

### Texto ou entradas novas: edição

Importe o pacote novo em Meus livros com a conta de criador. Ele vira a edição do livro e chega a quem
já tinha importado uma cópia, na próxima visita de cada pessoa. Quem nunca importou não recebe. Para
aplicar em todos na hora:

```bash
# Altera produção. O id é o do livro importado (`book_packs.id`).
node scripts/books/patch.mjs edition <id> "Texto completo e 192 entradas novas."
```

## Correção de OCR num pacote já gerado

`ocr_fix_pack.py <pasta layout> <pacote.book.json>` aplica `ocr_fix.fix_text` nos textos do pacote
(nomes e campos de texto), sem refazer o OCR, e guarda o original em `.bak`. Como a mudança é de
texto, publique o pacote novo como edição (seção anterior).
