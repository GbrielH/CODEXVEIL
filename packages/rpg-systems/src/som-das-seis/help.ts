/**
 * Ajuda do Som das Seis para quem nunca jogou, igual no site e no app (fonte única: os dois
 * consomem daqui). Palavras nossas.
 */

/** Termos que aparecem na ficha sem explicação. */
export const SDS_TERMS = {
  judge:
    'Juíza: quem conduz o jogo (a mestra). Narra o mundo, diz o alvo dos testes e decide o que a regra não cobre.',
  background:
    'Antecedente: o que a personagem aprendeu na vida (Combate, Negócios, Roubo...). O valor soma no 1d6 do teste.',
  target: 'Alvo: o número que o 1d6 + bônus precisa alcançar. Quem diz o alvo é a Juíza.',
} as const;

/** Bêbada: o mesmo texto no site e no app (antes o site e o app diziam coisas diferentes). */
export const SDS_DRUNK_STATE = {
  label: 'Bêbada',
  effect: '+1 na Defesa; −1 nos ataques e nos testes de Antecedente',
  note: 'A bebida também dá coragem: a Juíza pode dar um bônus em Coragem na cena.',
} as const;

/** Mãos do pôquer da mais forte para a mais fraca, com um exemplo cada, para o Duelo. */
export const SDS_HAND_RANKING = [
  { name: 'Royal flush', example: 'A, K, Q, J e 10 do mesmo naipe' },
  { name: 'Sequência de mesmo naipe', example: '5, 6, 7, 8 e 9 de copas' },
  { name: 'Quadra', example: 'quatro cartas iguais (quatro 7)' },
  { name: 'Full house', example: 'uma trinca e um par (três J e dois 4)' },
  { name: 'Flush', example: 'cinco cartas do mesmo naipe, fora de ordem' },
  { name: 'Sequência', example: 'cinco em ordem, naipes misturados (8, 9, 10, J, Q)' },
  { name: 'Trinca', example: 'três cartas iguais' },
  { name: 'Dois pares', example: 'dois pares diferentes (dois 3 e dois K)' },
  { name: 'Um par', example: 'duas cartas iguais' },
  { name: 'Carta alta', example: 'nada combina: vale a carta mais alta' },
] as const;

export const SDS_DUEL_HELP =
  'Cada duelista tem 2 cartas na mão e divide 5 cartas na mesa. Vale a melhor combinação de 5 entre as 7; quem tiver a mão mais forte atira primeiro e acerta onde apostou.';
