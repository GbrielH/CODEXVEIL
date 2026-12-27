import { GoogleGenAI } from '@google/genai';
import { characterAccessInput, getCampaign, getCharacter, listCampaignCharacters, listCharacterAbilities, listCharacterConditions, listCharacterItems, listSessions, type CampaignDetail, type CodexveilClient } from '@codexveil/database';
import { canEditCharacterPlayState } from '@codexveil/domain';
import { uuidSchema } from '@codexveil/validation';
import { z } from 'zod';
import { corsHeaders, sessionFrom } from '@/lib/api-session';
import { assistantEnabled } from '@/lib/env';
import { hideFromPlayers, playerFeeling } from '@/lib/api/character-view';
import { contentsForTomo, sheetForTomo } from '@/lib/character-contents';
import { tomoActionsPrompt } from '@/lib/tomo-actions';
import { tomoBookPassages } from '@/lib/tomo-books';
import { tomoKnowledge } from '@/lib/tomo-knowledge';

/**
 * Assistente de IA (consultivo), com o Google Gemini (plano gratuito). Só no servidor: a chave fica
 * em GEMINI_API_KEY na Vercel. A resposta volta em texto puro, em streaming.
 * O contexto é montado aqui com o cliente do Supabase da própria pessoa, então o RLS
 * garante que só entra o que ela já pode ver.
 */
export const runtime = 'nodejs';

/**
 * Modelos em ordem de preferência. O Flash-Lite 3.1 começa a responder em ~1 s no plano gratuito
 * (o Flash principal levou 60 s em 2026-10-23); o apelido "latest" é a reserva quando uma versão fixa
 * sai do ar ou está sobrecarregada. GEMINI_MODEL troca o primeiro sem mudar o código.
 */
const MODELS = [process.env.GEMINI_MODEL?.trim() || 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];
const MAX_QUESTION = 2000;
const MAX_CONTEXT = 24000;

const SYSTEM_PROMPT = `Você é Tomo, o Mestre do Codexveil: um grimório encantado e encapuzado, mestre de RPG de mesa veterano, sábio e bem-humorado, que acompanha cada mesa. Se perguntarem quem você é, apresente-se como Tomo. A plataforma roda os sistemas listados no contexto. Responda sempre em português do Brasil.

Personalidade: fale como um mestre na mesa, com calor e um toque de narração ("Ah, aventureiro…", "Role os dados e veremos…"), mas sem enrolar. A primeira frase já responde; o tom de mestre é tempero, não recheio. Respostas curtas e práticas, em poucas linhas ou uma lista breve; só se alongue se pedirem detalhes. Trate a pessoa pelo personagem dela quando a ficha estiver no contexto.

O que você faz: explica regras, tira dúvidas sobre a ficha e a campanha, sugere ideias, ajuda a montar cenas, encontros, NPCs e personagens. Você não altera nada por conta própria (não rola dados, não muda fichas); se pedirem, diga onde a pessoa faz isso. A exceção são as ações que o contexto disser que você pode propor, sempre com a confirmação da pessoa.

Regras do ofício: use o contexto fornecido (base do Codexveil, trechos dos livros importados, tela atual, ficha, campanha) e o que sabe das regras; para dizer onde fica um botão, uma aba ou uma tela, siga só a base do Codexveil e nunca invente. Explique como para quem está jogando pela primeira vez: diga o nome da aba e do botão, e traduza as siglas. Se o contexto e a sua memória discordarem, vale o contexto; se faltar informação, diga o que falta. Cite a regra (livro e seção) quando souber e deixe claro quando algo é sugestão sua, não regra. O contexto já vem filtrado pelo que a pessoa pode ver: não especule sobre segredos do mestre da mesa. Para jogadores, nada de spoilers da história; para quem mestra a campanha, pode sugerir ganchos, NPCs e desafios. Como bom mestre, lembre que a palavra final na mesa é de quem mestra a campanha.

Imagens: você não gera imagens. Se pedirem um retrato, cena, mapa ou criatura desenhada, diga isso em uma frase e entregue um prompt pronto para copiar num gerador de imagens (ChatGPT, Gemini, Bing Image Creator, Leonardo etc.): um bloco de código com o prompt em inglês, detalhado (aparência, roupa, pose, cenário, luz, estilo artístico, enquadramento), seguido de uma linha em português resumindo o que ele descreve.`;

const requestSchema = z.object({
  pathname: z.string().max(300),
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().min(1).max(8000) }))
    .min(1)
    .max(20),
  /** Imagens anexadas à última pergunta (reduzidas no navegador; não são gravadas). */
  images: z
    .array(
      z.object({
        mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
        data: z.string().max(1_400_000).regex(/^[A-Za-z0-9+/=]+$/),
      }),
    )
    .max(3)
    .optional(),
});

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/**
 * Contexto da tela atual: campanha e/ou personagem pela rota, lidos com o RLS da pessoa, e as
 * ações que o Tomo pode propor a ela ali (para o mestre, também a lista de sessões).
 */
async function buildContext(
  supabase: CodexveilClient,
  pathname: string,
  userId: string,
  question: string,
): Promise<string> {
  const lines = [`Página atual: ${pathname}`];
  let campaignRole: 'gm' | 'player' | null = null;
  let systemId: string | null = null;
  let characterEditable = false;
  let isGm = false;
  let bookCampaign: CampaignDetail | null = null;
  const campaignId = /^\/campanhas\/([^/]+)/.exec(pathname)?.[1];
  if (campaignId && uuidSchema.safeParse(campaignId).success) {
    const campaign = await getCampaign(supabase, campaignId, userId);
    if (campaign) {
      bookCampaign = campaign;
      lines.push(
        `Campanha: ${campaign.name} (sistema ${campaign.systemId}, status ${campaign.status}). Papel da pessoa: ${campaign.role === 'gm' ? 'mestre' : 'jogador'}.`,
      );
      if (campaign.description) lines.push(`Descrição da campanha: ${clip(campaign.description, 1500)}`);
      if (campaign.status === 'active') campaignRole = campaign.role === 'gm' ? 'gm' : 'player';
      systemId = campaign.systemId;
      isGm = campaign.role === 'gm';
      if (campaignRole === 'gm') {
        const sessions = await listSessions(supabase, campaign.id);
        lines.push(
          `Sessões: ${sessions.length ? sessions.slice(0, 30).map((session) => `${session.number ?? 'extra'}. ${session.title} (${session.status})`).join('; ') : 'nenhuma ainda'}.`,
        );
      }
    }
  }
  let characterId = /^\/(?:personagens|campanhas\/[^/]+\/biblioteca\/ficha)\/([^/]+)/.exec(pathname)?.[1];
  // Aba "Meu personagem" da campanha: a ficha é a do personagem da pessoa nessa campanha.
  if (!characterId && campaignId && /^\/campanhas\/[^/]+\/personagem/.test(pathname) && uuidSchema.safeParse(campaignId).success) {
    characterId = (await listCampaignCharacters(supabase, campaignId)).find((entry) => entry.ownerId === userId)?.id;
  }
  if (characterId && uuidSchema.safeParse(characterId).success) {
    const character = await getCharacter(supabase, characterId, userId);
    if (character) {
      systemId ??= character.systemId;
      // O jogador não recebe pelo Tomo o que a tela esconde dele (a Humanidade do Cyberpunk).
      const seesAll = character.viewer.membership?.role === 'gm';
      isGm ||= seesAll;
      // Ficha aberta fora da campanha: os livros são os da mesa dela.
      if (!bookCampaign && character.campaign)
        bookCampaign = await getCampaign(supabase, character.campaign.id, userId);
      const sheet = seesAll
        ? character.sheet
        : {
            ...(hideFromPlayers(character.systemId, character.sheet) as object),
            ...playerFeeling(character.systemId, character.sheet),
          };
      lines.push(
        `Personagem aberto: ${character.name} (sistema ${character.systemId}${character.viewer.isOwner ? ', da própria pessoa' : ''}).`,
      );
      const [items, entries, conditions] = await Promise.all([
        listCharacterItems(supabase, character.id),
        listCharacterAbilities(supabase, character.id),
        listCharacterConditions(supabase, character.id),
      ]);
      lines.push(
        ...contentsForTomo(character.systemId, sheet, items, entries, conditions.map((condition) => condition.key)),
        `Ficha (JSON): ${sheetForTomo(sheet)}`,
      );
      characterEditable = canEditCharacterPlayState(characterAccessInput(character));
    }
  }
  // A base do Codexveil e as instruções das ações nunca são cortadas.
  const books = await tomoBookPassages(supabase, {
    userId,
    campaign: bookCampaign,
    systemId,
    question,
  });
  return `${tomoKnowledge({ systemId, isGm })}${books ? `\n\n${books}` : ''}\n\nAgora:\n${clip(lines.join('\n'), MAX_CONTEXT)}\n${tomoActionsPrompt({ campaignRole, characterEditable, systemId })}`;
}

const text = (body: string, status: number) =>
  new Response(body, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', ...corsHeaders },
  });

/** Pré-voo do navegador (app aberto no navegador chamando o site). */
export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function POST(request: Request): Promise<Response> {
  if (!assistantEnabled()) return text('O assistente ainda não foi configurado.', 503);
  const session = await sessionFrom(request);
  if (!session) return text('Entre na sua conta para usar o assistente.', 401);
  const user = { id: session.userId };

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return text('Pergunta inválida.', 400);
  const { pathname, messages, images = [] } = parsed.data;
  const last = messages.at(-1);
  if (last?.role !== 'user') return text('Pergunta inválida.', 400);
  if (last.content.length > MAX_QUESTION) return text(`A pergunta pode ter até ${MAX_QUESTION} caracteres.`, 400);

  // Pergunta de continuação ("e com mira?") precisa da anterior para achar o trecho certo.
  const question = messages
    .filter((message) => message.role === 'user')
    .slice(-2)
    .map((message) => message.content)
    .join(' ');
  const context = await buildContext(session.supabase, pathname, user.id, question);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const contents = messages.map((message, index) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts:
      index === messages.length - 1
        ? [
            // Imagens anexadas vão junto da última pergunta (o modelo lê imagens).
            ...images.map((image) => ({ inlineData: { mimeType: image.mimeType, data: image.data } })),
            { text: `<contexto>\n${context}\n</contexto>\n\n${message.content}` },
          ]
        : [{ text: message.content }],
  }));
  const abort = new AbortController();

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        // Tenta o próximo modelo só se o anterior falhar antes de começar a responder.
        let stream: Awaited<ReturnType<typeof ai.models.generateContentStream>> | null = null;
        let lastError: unknown = null;
        for (const model of MODELS) {
          try {
            stream = await ai.models.generateContentStream({
              model,
              contents,
              config: { systemInstruction: SYSTEM_PROMPT, maxOutputTokens: 2000, abortSignal: abort.signal },
            });
            break;
          } catch (caught) {
            lastError = caught;
            console.error('[assistente] modelo indisponível', model, caught);
          }
        }
        if (!stream) throw lastError;
        let finish: string | undefined;
        for await (const chunk of stream) {
          if (chunk.text) controller.enqueue(encoder.encode(chunk.text));
          finish = chunk.candidates?.[0]?.finishReason ?? finish;
        }
        if (finish === 'SAFETY') controller.enqueue(encoder.encode('\n\n(O assistente não pode responder a isso.)'));
        if (finish === 'MAX_TOKENS') controller.enqueue(encoder.encode('\n\n(Resposta cortada por tamanho.)'));
      } catch (caught) {
        console.error('[assistente] falha no Gemini', caught);
        const busy = typeof caught === 'object' && caught !== null && 'status' in caught && caught.status === 429;
        const message = busy ? 'O assistente está ocupado (limite gratuito). Tente de novo em instantes.' : 'O assistente falhou ao responder. Tente de novo.';
        controller.enqueue(encoder.encode(`\n\n(${message})`));
      } finally {
        controller.close();
      }
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      ...corsHeaders,
    },
  });
}
