/**
 * Versão do leitor de pacotes de livro, por sistema. Arquivo leve de propósito: o site confere a
 * versão em toda página sem carregar os catálogos dos sistemas.
 *
 * AUMENTE o número do sistema sempre que uma mudança em `books/pack.ts` (ou nas renomeações em
 * `book-reader.ts`) mudar o resultado da leitura. Na próxima visita de cada pessoa, o Codexveil
 * lê de novo o arquivo que ela guardou e atualiza o livro, sem reimportar.
 */
export const BOOK_PARSER_VERSIONS: Readonly<Record<string, number>> = {
  dnd5e: 1,
  // 2: escolhas do Golem desperto (chassi, fonte de energia e tamanho) lidas do texto do livro.
  // 3: o mesmo para Moreau (herança) e Kallyanach (bônus de atributo e bênçãos).
  tormenta20: 3,
  assimilacao: 1,
  'triangle-agency': 1,
  ordem2: 1,
  'cyberpunk-red': 1,
};
