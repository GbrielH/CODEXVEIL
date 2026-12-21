# O Som das Seis — implantação no Codexveil

Sexto sistema do Codexveil: _O Som das Seis — um RPG de aventuras no Velho Oeste_, de Ramon
Mineiro. As regras são publicadas sob **CC BY-SA 4.0**, então os dados de regra ficam embutidos no
repositório, com crédito, sem pacote de livro para importar. As artes do livro têm autores próprios
(Matheus Graef, Dan Ramos, Piero Lucchesi, Pedro Caroba e Elora de Oliveira Cura) e **não** são
usadas. O PDF e o texto extraído não são versionados: o exemplar tem dados pessoais do comprador na
marca-d’água.

Na interface, quem conduz o jogo é chamado de **Juíza**, não de Mestre (aba “Mesa da Juíza”, rótulo
do papel e textos do sistema).

## Onde está

| Parte                       | Caminho                                                        |
| --------------------------- | -------------------------------------------------------------- |
| Dados do livro              | `packages/rpg-systems/src/som-das-seis/data.ts`                |
| Ficha (zod)                 | `packages/rpg-systems/src/som-das-seis/sheet.ts`               |
| Regras e cálculos           | `packages/rpg-systems/src/som-das-seis/rules.ts`               |
| Registro, licença, campanha | `packages/rpg-systems/src/som-das-seis/system.ts`, `index.ts`  |
| Testes                      | `packages/rpg-systems/src/som-das-seis/rules.test.ts`          |
| Criação (server action)     | `apps/web/src/app/(app)/personagens/actions-som-das-seis.ts`   |
| Assistente de criação       | `apps/web/src/components/characters/som-das-seis-wizard/`      |
| Ficha web                   | `apps/web/src/components/sheets/som-das-seis/sheet-screen.tsx` |
| App (ficha e criação)       | `apps/mobile/src/components/som-das-seis/`                     |
| Fronteira (Juíza)           | `apps/web/src/components/som-das-seis/fronteira.tsx`           |
| Peças visuais               | `apps/web/src/components/som-das-seis/ui.tsx`                  |
| Tema                        | `.sds-theme`, `.sds-sky` e `.sds-drum-spin` em `globals.css`   |
| Migração                    | `supabase/migrations/20261210130000_som_das_seis.sql`          |

## Regras implementadas

- Criação: 4 pontos de atributo (Físico, Agilidade, Intelecto, Coragem); 6 PV + 1d6+2 por Físico;
  Defesa 5; Iniciativa 1 + Coragem; Ações 1 + Agilidade; $150; Antecedentes com no máximo 2 no 1º
  nível; 2 habilidades (Another One Bites the Dust pede a manobra); Tormento 1d6 × 1d6.
- Testes: 1d6 + pontos contra 7 (a Juíza muda o alvo); Forçar a Rolagem (alvo −1); Teste de
  Atributo (sem forçar nem mudar o alvo); Teste de Sorte (par = SIM).
- Combate: acerto ≥ Defesa; cobertura +1/+2; surpresa −2; mira +1; 1 no dado sempre falha;
  confirmação de crítico (6+6 e 1+1) com as tabelas; munição e recarga por arma; modificações de
  arma e itens de defesa que quebram no fim do combate; dano; à beira da morte (1 ou 6 volta com 1
  PV); Fortunate Son uma vez por combate (“no mesmo combate”, como no livro); descanso no mato
  (1d3+1) e na cama (1d6+2); Nível de Porre (2d6); Mãos ao Alto.
- Cartas de Sina: baralho virtual, no máximo 2 por sessão; refazer um teste ou reduzir 1d6 de dano;
  fim da sessão devolve as cartas e renova os usos por sessão.
- Duelo: Texas Hold’em (2 cartas por duelista, 5 na mesa, reveladas 3 + 1 + 1), as 10 mãos de poker
  com desempate, uso e troca das Cartas de Sina, fuga = honra ferida (−1 permanente contra o
  oponente).
- XP pelas 5 perguntas (mais as perguntas extras da mesa), subida de nível, reputação (−1/0/+1 e
  nome) e recompensa pela tabela de 20 crimes.
- Montaria: 3 pontos entre Potência e Vigor, vida, Fidelidade 1–4 e teste de corrida (1d6 +
  Potência + Montaria).
- PDJs: fórmulas por Nível de Poder (comum e importante), 8 prontos, 12 animais, habilidades de
  exemplo e gerador 1d66 (nome, característica, atividade, reação).
- Fronteira (aba só da Juíza): paisagens, localidades com comércio e saloon, hospitalidade,
  problemas, boatos, gangues, procurados com recompensa, aventuras (condenado, situação,
  empecilho), encontros de viagem, tabelas de combate, guia de desgraças e a aventura pronta **O
  Trem das Onze** (resumo, 9 áreas, lado de fora em 1d6 e 6 PDJs, só como dados estruturados).
- Campanha: tom (a combinar, faroeste espaguete ou pesado), linhas fora da mesa, pontos de
  Antecedentes (4 ou 5), XP por nível e perguntas extras de XP. O aviso de consentimento aparece na
  criação e na configuração da campanha, no assistente de criação e na Fronteira.

## Regras da casa (lacunas do livro)

Todas aparecem na interface marcadas como “Regra da casa do Codexveil”.

1. **Pontos de Antecedentes:** 4 + Intelecto (texto do capítulo). O resumo da p. 47 diz 5; a
   campanha (ou a ficha pessoal) pode escolher 5.
2. **Subir de nível:** o livro não tem tabela de XP e a página de bônus por nível está em branco.
   Cada nível dá +1 habilidade à escolha e +1 ponto de atributo; o XP exigido é nível atual × XP
   por nível da campanha (padrão 10).
3. **Montaria:** atributo Vigor (nome usado nas fichas); vida = 1d6+6 por ponto de Vigor;
   Defesa = 5 + Vigor; Dano = 6 + Potência. Fidelidade 4 segue o texto (+1 em Vigor).
4. **Baralho:** 52 cartas (o livro fala em 54, sem os coringas).
5. **Naipes mostrados só como ícones** no livro (tamanho da localidade, índole do comércio exceto
   Copas, hospitalidade, tipo de procurado e tipo de encontro de viagem): a associação foi deduzida
   pelo conteúdo de cada tabela.
6. **Saloon e comércio:** o livro lista os 4 tipos de saloon sem dizer como sortear (o gerador
   escolhe ao acaso) e tem duas tabelas de comércio sem dizer qual usar (o gerador mostra as duas
   para a Juíza escolher).

## Ficha em abas iguais (2026-12-21)

Site e app: Jogo, Habilidades e Tormento, Cartas de Sina, Duelo, Montaria e bolsa, Evolução,
Personagem (`sheet-tabs.ts`). O bônus de ataque mostra a conta (`attackBonusBreakdown`), as bolinhas e
os "Ajustes do teste" salvam com aviso (os ajustes ficam no aparelho) e o crédito CC BY-SA de Ramon
Mineiro aparece também no fim da aba Personagem do app.

## Não implementado ainda

- No app Android (desde 2026-12-11) há criação e ficha com abas: jogo (munição, recarga, crítico,
  morte, descanso, fim do combate), Cartas de Sina, XP e subida de nível, montaria (vida e
  Fidelidade) e bolsa (depois também duelo, loja e montar a montaria; ver abaixo). No app, a
  criação deixa os $150 intactos e as rolagens são locais (não vão ao mural),
  como nas outras fichas do app.
- Desde 2026-12-11 (site e app): excluir personagem pela ficha, bolsa com as armas, Carta de Sina
  refazendo o último teste e reduzindo o dano, composição dos bônus derivados e banner de faroeste
  (`frontierSceneSvg`). No site, compra acima do dinheiro bloqueada na hora e −1 de bêbada nos
  testes de Antecedente.
- Desde 2026-12-11 também no app: duelo, loja (com o bloqueio por dinheiro) e montar a montaria,
  com as regras no pacote (`buyShopItem`, `setMountPoints`, `rollMountLife`, `startDuel`,
  `swapDuelCard`, `advanceDuel`). Só a Fronteira (da Juíza) fica no site.
- Armas conferidas com a tabela do livro (p. 36) em 2026-12-11: as 14 batem em preço, munição,
  recarga e dano. Revólver: 1d6 perto e longe.
- Visualização própria do PDJ no editor da biblioteca (o roteiro mostra NP, PV, Defesa, ações e
  dano; o editor de criaturas continua genérico).
- Nada foi conferido no navegador nem no Android: as verificações foram typecheck, lint, testes
  unitários e build.
