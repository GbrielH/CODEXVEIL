/**
 * Ajuda do Ordem Paranormal 2 (playtest) para quem nunca jogou, igual no site e no app. Palavras
 * nossas; os personagens prontos e as regras ficam no material importado.
 */

/** Termos que aparecem na ficha e no mural. */
export const ORDEM2_TERMS = {
  test: 'Teste: você rola o dado do atributo e o da perícia (e outros que a cena der) e soma os 3 maiores. Precisa chegar na DT, a dificuldade que o mestre diz.',
  ra: 'RA (rolagem alta): o maior dado que sobrou no teste. RB (rolagem baixa): o menor. O dano das armas usa um deles: "RA+3" é o maior dado do ataque mais 3.',
  fear: 'Pavor: um dado extra de medo. Todo dado do teste menor que ele é anulado; se o pavor tirar 1, o medo passa.',
  dice: 'Os dados mostram o quanto você é bom: d4 destreinado, d6 treinado, d8 especialista, d10 mestre, d12 grão-mestre.',
  vitals:
    'PV (pontos de vida) acabam com ferimentos; PD (pontos de determinação) acabam com o desgaste da mente e pagam habilidades.',
} as const;

/** Passo a passo para copiar uma ficha pronta do playtest (ou montar uma com o mestre). */
export const ORDEM2_GUIDE = [
  'Escolha com o mestre um dos agentes prontos do playtest (ou combinem um do zero).',
  'Copie o perfil, a vocação e o nível.',
  'Copie o dado de cada atributo (Físico, Mente, Emoção) e de cada perícia treinada; as outras ficam em d4.',
  'Copie os PV e os PD máximos da ficha pronta.',
  'Anote habilidades e equipamento (arma com o dano no formato do livro, como "RA+3").',
  'Escreva as relações e o histórico com as suas palavras.',
] as const;
