/**
 * Abas da ficha de cada sistema, na ordem em que aparecem. O site e o app leem daqui: mesma lista,
 * mesmos nomes, na campanha e na ficha pessoal. As do Cyberpunk RED ficam em
 * `cyberpunk-red/help.ts` (a aba Rede só existe para quem usa cyberdeck).
 */
export const SHEET_TABS = {
  dnd5e: [
    { value: 'jogo', label: 'Jogo' },
    { value: 'atributos', label: 'Atributos' },
    { value: 'inventario', label: 'Inventário' },
    { value: 'habilidades', label: 'Habilidades e magias' },
    { value: 'personagem', label: 'Personagem' },
    { value: 'evolucao', label: 'Evolução' },
  ],
  tormenta20: [
    { value: 'jogo', label: 'Jogo' },
    { value: 'pericias', label: 'Atributos e perícias' },
    { value: 'poderes', label: 'Poderes e magias' },
    { value: 'inventario', label: 'Inventário' },
    { value: 'personagem', label: 'Personagem' },
    { value: 'evolucao', label: 'Evolução' },
  ],
  assimilacao: [
    { value: 'jogo', label: 'Jogo' },
    { value: 'infectado', label: 'Infectado' },
    { value: 'equipamento', label: 'Equipamento' },
    { value: 'historia', label: 'História' },
    { value: 'personagem', label: 'Personagem' },
  ],
  'triangle-agency': [
    { value: 'agencia', label: 'Agência' },
    { value: 'arc', label: 'ARC' },
    { value: 'vida', label: 'Vida e Tempo' },
    { value: 'missao', label: 'Missão' },
  ],
  ordem2: [
    { value: 'jogo', label: 'Jogo' },
    { value: 'ficha', label: 'Ficha' },
    { value: 'equipamento', label: 'Habilidades e equipamento' },
    { value: 'historia', label: 'Relações e história' },
  ],
  'som-das-seis': [
    { value: 'jogo', label: 'Jogo' },
    { value: 'habilidades', label: 'Habilidades e Tormento' },
    { value: 'sina', label: 'Cartas de Sina' },
    { value: 'duelo', label: 'Duelo' },
    { value: 'montaria', label: 'Montaria e bolsa' },
    { value: 'evolucao', label: 'Evolução' },
    { value: 'personagem', label: 'Personagem' },
  ],
} as const;

export type SheetTab<System extends keyof typeof SHEET_TABS> =
  (typeof SHEET_TABS)[System][number]['value'];

/** Lista pronta para o seletor de abas do sistema. */
export function sheetTabs<System extends keyof typeof SHEET_TABS>(
  system: System,
): { value: SheetTab<System>; label: string }[] {
  return SHEET_TABS[system].map(({ value, label }) => ({ value, label }));
}
