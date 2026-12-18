# Cyberpunk RED — implantação no Codexveil

Sétimo sistema do Codexveil (`cyberpunk-red`, 2026-12-17). O livro é protegido por direitos autorais:
**nenhum texto, tabela ou arte dele está no repositório**. O código guarda só a lógica do jogo (fórmulas,
limites, nomes curtos de atributos, perícias e papéis) e o extrator. Preços, armas, armaduras, cyberware,
programas, lesões, modelos de STATs, lifepath e texto corrido vêm do pacote que cada pessoa gera do
próprio exemplar e importa em **Meus livros**. Sem o livro, a criação mostra o aviso padrão e não abre.

## Onde está

| Parte                        | Caminho                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| STATs, perícias, papéis      | `packages/rpg-systems/src/cyberpunk-red/data.ts`                                                   |
| Ficha (zod)                  | `packages/rpg-systems/src/cyberpunk-red/sheet.ts`                                                  |
| Regras e cálculos            | `packages/rpg-systems/src/cyberpunk-red/rules.ts`                                                  |
| Criação, catálogo e preços   | `packages/rpg-systems/src/cyberpunk-red/creation.ts`                                               |
| Jogo (testes, ataque, loja)  | `packages/rpg-systems/src/cyberpunk-red/play.ts`                                                   |
| Formato e leitor do livro    | `packages/rpg-systems/src/cyberpunk-red/books/pack.ts`                                             |
| Registro, licença e campanha | `packages/rpg-systems/src/cyberpunk-red/system.ts`                                                 |
| Extrator do PDF              | `scripts/books/cyberpunk_red.py`                                                                   |
| Criação no site              | `apps/web/src/components/characters/cyberpunk-red-wizard/`, `actions-cyberpunk-red.ts`             |
| Ficha no site                | `apps/web/src/components/sheets/cyberpunk-red/`                                                    |
| Criação e ficha no app       | `apps/mobile/src/components/cyberpunk-red/`                                                        |
| Inimigos e leitor do livro   | `apps/web/src/components/library/cyberpunk-enemy.tsx`, `components/books/cyberpunk-entry-view.tsx` |
| Tema neon                    | `.cp-theme` e `.cp-grid` em `globals.css`; `neonCitySceneSvg` em `packages/ui/src/scene.ts`        |
| Migração                     | `supabase/migrations/20261217100000_cyberpunk_red.sql`                                             |

O cenário do tema (skyline, chuva e letreiros) é desenho próprio em SVG. Nada vem do livro, do
videogame nem do anime.

## Livro privado (fora do Git)

```sh
<venv>/python -X utf8 -I scripts/books/cyberpunk_red.py "<Cyberpunk-red.pdf>" <saida>/cyberpunk-red.book.json
```

Pacote `codexveil.cyberpunk-red.book`. Resultado em 2026-12-17: 945 entradas, nenhuma recusada pelo
leitor — 266 equipamentos, 96 peças de cyberware, 27 programas, 22 lesões críticas, 10 papéis, 69 tabelas de
lifepath, 2 tabelas de regra, 407 seções e 46 entradas do capítulo do mestre. O PDF é uma tradução de fãs
com trechos em inglês; os nomes ficam como estão no arquivo.

Jogadores leem papéis, equipamento, cyberware, programas, lesões, lifepath, tabelas e seções. As entradas
`cp_gm` ficam com o dono do livro e os mestres (regra no banco, com teste de RLS). O livro entra na
atualização automática como os outros: leitor versionado, errata e original privado.

## Regras implementadas

- **Criação** pelos três métodos do livro: Rato de Rua (modelo inteiro), Edgerunner (um d10 por STAT e 86
  pontos de perícia) e Pacote Completo (62 pontos de STAT, 86 de perícia, 2.550eb e 800eb de moda). Inclui
  idioma da origem, pontos da habilidade de papel, pacote do papel com as escolhas, compras, perda média
  de Humanidade, bases de cyberware e lifepath. O mestre limita os métodos e os pontos de STAT nas regras da
  campanha.
- **Testes:** STAT + perícia + 1d10 contra a DV; empate falha. 10 natural soma outro d10 e 1 natural
  subtrai. Sorte, modificador, ferimento, lesões, armadura, cyberware e Humanidade entram sozinhos.
- **Combate:** DV por arma e alcance (do livro), mirado, automático, supressivo, corpo a corpo, munição,
  recarga e qualidade da arma.
- **Dano:** SP por local, armadura que só se desgasta quando o dano passa, cabeça em dobro, metade da SP no
  corpo a corpo, antiblindagem, escudo, lesão crítica (+5 direto), estados de ferimento, Teste de Morte,
  estabilização e cura por dia.
- **Humanidade:** perda rolada na instalação em jogo, máximo reduzido por peça, EMP pela dezena, terapia
  padrão (2d6) e extrema (4d6) e aviso de cyberpsicose.
- **NET:** ações por posto, testes de Interface, programas, REZ e slots do cyberdeck.
- **Evolução:** Pontos de Melhoria em perícias, papéis e um papel novo.
- **Campanha:** dado padrão 1d10, convite que leva à criação, inimigos com bloco próprio, tema e efeitos de
  jogador no app.

## Regras da casa e leituras da regra

O livro é omisso ou a ficha simplifica nestes pontos. Cada escolha está aqui para a mesa poder mudar:

- Techcabelo com Pigmentação soma +2 no total, e não duas vezes.
- Bônus que dependem da cena (Audição Amplificada, Audiovox, Techscanner, Lente de Aumento) não entram
  sozinhos: use o modificador do próximo teste.
- A Deflexão de Dano do Solo reduz o dano depois da armadura.
- Blindagem implantada tem uma SP só para corpo e cabeça e se desgasta junto com a vestida.
- O preço por qualidade de uma arma fora da tabela usa a faixa de preço vizinha.
- Munição é vendida em lotes de 10; granadas e mísseis, por unidade.
- Armas exóticas usam os números do tipo em que se baseiam.
- Cyberware em par custa e perde Humanidade duas vezes. Comprado em jogo, um resultado de Humanidade vale
  para cada peça.
- Os PV não passam de 0 na trilha: 0 é o estado mortalmente ferido.
- Sorte volta com o botão "Nova sessão", não sozinha.
- Programas atacam com Interface + ATK + 1d10.
- O segundo d10 do crítico aparece no mural como uma rolagem à parte.
- A munição de armas implantadas não é contada.
- Serviços, estilo de vida e moradia não aparecem na loja da criação, só na da ficha.

## Fora do alcance por enquanto

- Duração de programas, mapa de arquitetura da NET, veículos com ficha própria e equipe do Exec ou do Lawman
  são anotações de texto.
- Efeitos do fogo supressivo e do tiro mirado em partes do corpo aparecem como dica; a mesa aplica.
- A biblioteca não importa os inimigos do livro prontos: o mestre cria pelo bloco de inimigo.
- Nada foi conferido no navegador, num Android ou com o livro importado no Supabase real.
