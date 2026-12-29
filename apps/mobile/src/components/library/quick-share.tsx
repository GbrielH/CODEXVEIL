import {
  changeLibraryBatch,
  libraryBatch,
  libraryBatchMessage,
  libraryShareHint,
  libraryShareLabel,
  libraryShareStatus,
  type LibraryShare,
  type LibraryShares,
} from '@codexveil/database';
import { Eye, EyeOff } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { AppText } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';
import { useContactRelease } from './contact-release';

export function useQuickShare(
  campaignId: string,
  onSaved: (shares: LibraryShares) => void,
  reload: () => void,
) {
  const toast = useToast();
  const confirm = useConfirm();
  const contact = useContactRelease(campaignId);
  const lock = useRef(false);
  const [pending, setPending] = useState<Record<string, boolean> | null>(null);

  const change = async (shares: LibraryShare[], visible: boolean, batch: boolean) => {
    if (lock.current || !shares.length) return;
    lock.current = true;
    try {
      if (batch) {
        const accepted = await confirm({
          title: visible ? 'Mostrar todas?' : 'Esconder todas?',
          message: libraryBatchMessage(shares, visible),
          confirmLabel: visible ? 'Mostrar todas' : 'Esconder todas',
          tone: visible ? 'primary' : 'danger',
        });
        if (!accepted) return;
      }
      setPending(Object.fromEntries(shares.map((share) => [share.id, visible])));
      const { saved, failures } = await changeLibraryBatch(
        getSupabase(),
        campaignId,
        shares,
        visible,
      );
      onSaved(saved);
      if (failures.length) {
        toast({
          tone: 'danger',
          title:
            shares.length === 1
              ? 'A visibilidade não mudou'
              : `${Object.keys(saved).length} de ${shares.length} cartões atualizados`,
          description: failureMessage(
            failures[0],
            'Confira a imagem e o público em Revelações e tente novamente.',
          ),
        });
      }
      reload();
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'A visibilidade não mudou',
        description: failureMessage(error),
      });
      reload();
    } finally {
      setPending(null);
      lock.current = false;
    }
  };

  const control = (share: LibraryShare | undefined, name: string) => {
    if (!share) return null;
    const visible = pending?.[share.id] ?? share.visible;
    const blocked = !visible && 'edited' in share && share.edited;
    const Icon = visible ? Eye : EyeOff;
    return (
      <View style={{ gap: spacing[1], paddingHorizontal: spacing[2], paddingBottom: spacing[2] }}>
        <AppText variant="small" accessibilityLiveRegion="polite">
          {libraryShareStatus(share, visible)}
        </AppText>
        <AppText variant="muted">{libraryShareHint(share)}</AppText>
        <Button
          variant={visible ? 'ghost' : 'secondary'}
          label={libraryShareLabel(visible)}
          accessibilityLabel={`${libraryShareLabel(visible)} — ${name}`}
          icon={<Icon size={18} color={colors.fgAccent} />}
          disabled={pending !== null || blocked}
          onPress={() => void change([share], !visible, false)}
        />
        {contact(share)}
      </View>
    );
  };

  const batch = (shares: (LibraryShare | undefined)[]) => {
    const show = libraryBatch(shares, true);
    const hide = libraryBatch(shares, false);
    if (show.length + hide.length < 2) return null;
    return (
      <View style={{ gap: spacing[1] }}>
        {show.length ? (
          <Button
            variant="secondary"
            label={`Mostrar todas (${show.length})`}
            disabled={pending !== null}
            onPress={() => void change(show, true, true)}
          />
        ) : null}
        {hide.length ? (
          <Button
            variant="ghost"
            label={`Esconder todas (${hide.length})`}
            disabled={pending !== null}
            onPress={() => void change(hide, false, true)}
          />
        ) : null}
      </View>
    );
  };

  return { control, batch };
}
