/**
 * Ajuda do Assimilação RPG para quem nunca jogou, igual no site e no app. Palavras nossas;
 * as regras completas ficam no livro importado.
 */
import type { Aptitude } from './sheet';

/** Uma linha do que cada aptidão cobre. */
export const ASSIM_APTITUDE_HELP: Record<Aptitude, string> = {
  influencia: 'Convencer, liderar e mexer com os outros.',
  percepcao: 'Notar detalhes, ouvir, farejar perigo.',
  potencia: 'Força bruta e resistência do corpo.',
  reacao: 'Reflexo e velocidade para agir antes do perigo.',
  resolucao: 'Firmeza da mente: aguentar dor, medo e pressão.',
  sagacidade: 'Raciocínio rápido, astúcia e improviso.',
  biologia: 'Plantas, animais e o que a Assimilação faz com eles.',
  erudicao: 'Estudo, leitura, história e saber acadêmico.',
  engenharia: 'Máquinas, eletricidade, construção e conserto.',
  geografia: 'Terreno, mapas, rotas e clima.',
  medicina: 'Tratar ferimentos, doenças e venenos.',
  seguranca: 'Fechaduras, alarmes, vigilância e defesa de lugares.',
  armas: 'Usar e cuidar de armas.',
  atletismo: 'Correr, saltar, escalar, nadar.',
  expressao: 'Arte, atuação e comunicação que toca as pessoas.',
  furtividade: 'Esconder-se e mover-se sem ser notado.',
  manufaturas: 'Fabricar e improvisar objetos com as mãos.',
  sobrevivencia: 'Achar abrigo, comida e água; rastrear.',
};

/** Termos que aparecem na criação e na ficha. */
export const ASSIM_TERMS = {
  aptitudes:
    'Aptidões: num teste você junta dados de um Instinto (d6, o que você é por natureza) e de um Conhecimento ou Prática (d10, o que você aprendeu). Quanto maior o valor, mais dados.',
  results:
    'Os dados têm símbolos em vez de números: Sucesso (é o que faz a ação dar certo), Adaptação (um ganho extra) e Pressão (uma complicação). Você escolhe quais dados manter.',
  tug: 'Cabo de Guerra: 10 níveis divididos entre Determinação (a vontade humana) e Assimilação (o quanto a coisa tomou você). Quando um sobe, o outro desce.',
} as const;
