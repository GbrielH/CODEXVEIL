/**
 * Ajuda do D&D 5e para quem nunca jogou, igual no site e no app. Palavras nossas.
 */
import type { Ability } from './abilities';

/** O que cada atributo mede, em uma linha. */
export const DND_ABILITY_HELP: Record<Ability, string> = {
  str: 'Força: músculo. Ataques corpo a corpo, levantar, empurrar, escalar.',
  dex: 'Destreza: agilidade e mira. Armas à distância, esquiva, furtividade, iniciativa.',
  con: 'Constituição: saúde e fôlego. Soma nos pontos de vida.',
  int: 'Inteligência: raciocínio e memória. Magia de magos, investigar, saber coisas.',
  wis: 'Sabedoria: percepção e intuição. Magia de clérigos e druidas, notar perigos.',
  cha: 'Carisma: presença. Convencer, enganar, intimidar; magia de bardos e feiticeiros.',
};

/** Siglas da ficha. */
export const DND_TERMS = {
  modifier:
    'Modificador: o número que entra na rolagem. Sai do valor do atributo: 10–11 dá +0, cada 2 pontos acima soma +1, cada 2 abaixo tira 1.',
  ac: 'CA (Classe de Armadura): o quanto é difícil te acertar. O ataque inimigo precisa chegar nela.',
  dc: 'CD (Classe de Dificuldade): o número que um teste precisa alcançar. O mestre diz, ou vem de uma magia ou habilidade.',
  save: 'Salvaguarda: teste para resistir a algo (veneno, magia, explosão). Com proficiência, você soma o bônus de proficiência.',
  proficiency: 'Bônus de proficiência: +2 no 1º nível; soma no que o personagem sabe fazer bem.',
} as const;
