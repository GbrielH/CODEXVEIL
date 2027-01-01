import {
  CP_DECK_ITEM,
  bookWeapon,
  cpExplain,
  cpPurchasePreview,
  type CpWeaponPicture,
  CP_MONEY_TEXT_MAX,
  buyItem,
  chromeConfirmCopy,
  chromeLook,
  confirmedPurchase,
  humanitySign,
  purchaseCost,
  purchaseDetail,
  withPieceSide,
  type CpCartLine,
  type CpCatalogItem,
  type CpChromeCheck,
  type CpCyberware,
  type CpQuality,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/primitives';
import { spacing } from '@/lib/theme';
import { ChromePromptCard } from './chrome-image';
import { WeaponPicture } from './weapon-picture';
import { eb, neon, type CpMobileApi } from './ui';

interface PurchaseRequest {
  title: string;
  message: string;
  weapon?: CpWeaponPicture | undefined;
  confirmLabel: string;
  /** Descrição do movimento no histórico (`null`: nada a pagar). */
  note: { text: string; onChange: (text: string) => void } | null;
}

/** Diz a `usePurchase` que a tela mostra os diálogos dele. */
function Shown({ shownRef }: { shownRef: RefObject<boolean> }) {
  useEffect(() => {
    shownRef.current = true;
    return () => {
      shownRef.current = false;
    };
  }, [shownRef]);
  return null;
}

/** Confirmação da compra com a descrição do histórico, que o diálogo comum do app não tem. */
function PurchaseDialog({
  request,
  onFinish,
}: {
  request: PurchaseRequest;
  onFinish: (confirmed: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(request.note?.text ?? '');
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => onFinish(false)}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{
          flex: 1,
          justifyContent: 'center',
          paddingHorizontal: spacing[5],
          paddingTop: insets.top + spacing[3],
          paddingBottom: insets.bottom + spacing[3],
          backgroundColor: 'rgba(8, 8, 10, 0.82)',
        }}
      >
        <View
          accessibilityViewIsModal
          style={{
            flexShrink: 1,
            gap: spacing[3],
            padding: spacing[4],
            width: '100%',
            maxWidth: 480,
            alignSelf: 'center',
            borderWidth: 1,
            borderColor: neon.line,
            borderRadius: 12,
            backgroundColor: neon.card,
          }}
        >
          <AppText variant="heading" accessibilityRole="header">
            {request.title}
          </AppText>
          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: spacing[3] }}
          >
            {request.weapon ? <WeaponPicture weapon={request.weapon} /> : null}
            <AppText>{request.message}</AppText>
            {request.note ? (
              <Field
                label="Descrição no histórico de edinhos"
                value={text}
                maxLength={CP_MONEY_TEXT_MAX}
                onChangeText={setText}
              />
            ) : null}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: spacing[3] }}>
            <Button
              label="Cancelar"
              variant="secondary"
              onPress={() => onFinish(false)}
              style={{ flex: 1 }}
            />
            <Button
              label={request.confirmLabel}
              onPress={() => {
                request.note?.onChange(text);
                onFinish(true);
              }}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** O mesmo diálogo com imagem também serve para a sacola da criação. */
export function useCreationPurchaseDialog() {
  const [request, setRequest] = useState<PurchaseRequest | null>(null);
  const resolver = useRef<((confirmed: boolean) => void) | null>(null);
  useEffect(
    () => () => {
      resolver.current?.(false);
      resolver.current = null;
    },
    [],
  );
  const confirmPurchase = (next: Omit<PurchaseRequest, 'note'>) =>
    new Promise<boolean>((resolve) => {
      resolver.current?.(false);
      resolver.current = resolve;
      setRequest({ ...next, note: null });
    });
  const finish = (confirmed: boolean) => {
    resolver.current?.(confirmed);
    resolver.current = null;
    setRequest(null);
  };
  return {
    confirmPurchase,
    purchaseDialog: request ? <PurchaseDialog request={request} onFinish={finish} /> : null,
  };
}

/**
 * Compra de qualquer item do livro (igual ao site), usada pelas abas Equipamento e Cromo: confirma
 * implantes com o que vai acontecer, desconta o dinheiro, aplica a Humanidade e já instala.
 */
export function usePurchase(api: CpMobileApi): {
  buy: (
    line: CpCartLine,
    item: Pick<CpCatalogItem, 'name'>,
    check: CpChromeCheck | null,
    options?: { quality?: CpQuality; free?: boolean },
  ) => Promise<void>;
  /** Confirmação da compra e, depois de instalar cromo visível, o prompt para a foto. */
  extras: ReactNode;
} {
  const [request, setRequest] = useState<PurchaseRequest | null>(null);
  const resolver = useRef<((confirmed: boolean) => void) | null>(null);
  const simple = useConfirm();
  // Tela que ainda não mostra `extras`: vale a confirmação comum, com a descrição pronta.
  const shownRef = useRef(false);
  const confirm = (next: PurchaseRequest) =>
    !shownRef.current
      ? simple(next)
      : new Promise<boolean>((resolve) => {
          resolver.current?.(false);
          resolver.current = resolve;
          setRequest(next);
        });
  const finish = (confirmed: boolean) => {
    resolver.current?.(confirmed);
    resolver.current = null;
    setRequest(null);
  };
  const [installed, setInstalled] = useState<CpCyberware | null>(null);
  return {
    buy: (line, item, check, { quality = 'padrao', free = false } = {}) =>
      api.run(async () => {
        const { sheet, book } = api;
        const chrome = line.kind === 'cp_cyberware';
        const cost = free ? 0 : purchaseCost(book, line, quality);
        if (cost > sheet.money) {
          api.notify(
            'warning',
            'Dinheiro insuficiente',
            `${item.name} custa ${eb(cost)} e você tem ${eb(sheet.money)}. Nada foi cobrado.`,
          );
          return;
        }
        const choice = purchaseDetail(book, line);
        const chosen = choice?.options.find((option) => option.value === line.detail)?.label;
        const copies =
          line.kind === 'cp_program' &&
          sheet.netrunning.programs.some((program) => program.key === line.key);
        const preview = cpPurchasePreview(book, sheet, line, check, quality);
        const weapon = bookWeapon(book, line);
        const copy = chrome
          ? chromeConfirmCopy(item.name, check)
          : {
              title: copies ? `Comprar outra cópia de ${item.name}?` : `Comprar ${item.name}?`,
              warning: '',
              confirmLabel: copies ? 'Comprar outra cópia' : 'Comprar',
            };
        // Descrição do movimento no histórico de edinhos: já vem escrita e pode ser trocada.
        const fallback = `Compra: ${item.name}${chosen ? ` (${chosen})` : ''}`.slice(
          0,
          CP_MONEY_TEXT_MAX,
        );
        const note = { text: fallback };
        if (
          !(await confirm({
            title: cpExplain(copy.title),
            weapon,
            message: [
              preview.message,
              cost > 0
                ? `Custa ${eb(cost)}. Você tem ${eb(sheet.money)} e fica com ${eb(sheet.money - cost)}.`
                : '',
            ]
              .filter(Boolean)
              .join('\n\n'),
            confirmLabel: copy.confirmLabel,
            note:
              cost > 0
                ? {
                    text: fallback,
                    onChange: (text) => {
                      note.text = text;
                    },
                  }
                : null,
          }))
        )
          return;
        const bought = await buyItem(
          line.kind === 'cp_cyberware' ? api.hiddenRoll : api.roll,
          sheet,
          book,
          line,
          quality,
          free,
        );
        if (!bought) {
          api.notify(
            'warning',
            'Compra não concluída',
            'Confira o espaço disponível e a rolagem necessária. Nada foi cobrado.',
          );
          return;
        }
        let left = sheet.money;
        let changed = false;
        const saved = await api.update((current) => {
          left = current.money;
          const next = confirmedPurchase(sheet, bought, current, note.text.trim() || fallback);
          changed = !next && bought.cost <= left;
          return next ?? current;
        });
        if (!saved) return;
        if (changed) {
          api.notify(
            'warning',
            'A ficha mudou durante a compra',
            'Confira os itens e confirme a compra de novo. Nada foi cobrado.',
          );
          return;
        }
        if (bought.cost > left) {
          api.notify(
            'warning',
            'Dinheiro insuficiente',
            `${item.name} custa ${eb(bought.cost)} e você tem ${eb(left)}. Nada foi cobrado.`,
          );
          return;
        }
        const before = new Set(sheet.cyberware.map((piece) => piece.id));
        const fresh = bought.sheet.cyberware.find(
          (piece) => !before.has(piece.id) && chromeLook(piece),
        );
        if (fresh) setInstalled(withPieceSide(bought.sheet, fresh));
        api.notify(
          'success',
          line.grade === 'medica' || free
            ? `${item.name} instalado`
            : `${item.name}: −${eb(bought.cost)}`,
          bought.humanity
            ? api.showHumanity
              ? `Humanidade −${bought.humanity}.`
              : humanitySign(bought.sheet).text
            : line.kind === 'cp_cyberware' &&
                bought.sheet.cyberware.some((piece) => piece.humanityDice)
              ? 'Já está no seu corpo. O preço na mente aparece em "Como você se sente", no topo da ficha.'
              : line.key === CP_DECK_ITEM && sheet.netrunning.deckSlots
                ? 'Está no inventário. Para usar, escolha este deck na aba Net.'
                : undefined,
        );
      }),
    extras: (
      <>
        <Shown shownRef={shownRef} />
        {request ? <PurchaseDialog request={request} onFinish={finish} /> : null}
        {installed ? (
          <ChromePromptCard piece={installed} mode="add" onClose={() => setInstalled(null)} />
        ) : null}
      </>
    ),
  };
}
