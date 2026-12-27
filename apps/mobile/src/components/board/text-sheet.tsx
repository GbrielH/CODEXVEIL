import { useState } from 'react';
import { KeyboardAvoidingView, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/primitives';
import { colors, spacing } from '@/lib/theme';

/** Editor de um texto em tela cheia. Só fecha sozinho quando `onSave` devolve `true`. */
export function TextSheet({
  title,
  hint,
  label,
  initial,
  saveLabel,
  onSave,
  onClose,
}: {
  title: string;
  hint?: string;
  label: string;
  initial: string;
  saveLabel: string;
  onSave: (text: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const done = await onSave(text);
    setBusy(false);
    if (done) onClose();
  };
  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.root} behavior="padding">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            gap: spacing[4],
            padding: spacing[4],
            paddingTop: insets.top + spacing[4],
          }}
        >
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
          {hint ? <AppText variant="muted">{hint}</AppText> : null}
          <Field
            label={label}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={5000}
            autoFocus
          />
        </ScrollView>
        <View style={[styles.actions, { paddingBottom: insets.bottom + spacing[3] }]}>
          <Button
            label="Cancelar"
            variant="ghost"
            disabled={busy}
            onPress={onClose}
            style={{ flex: 1 }}
          />
          <Button
            label={saveLabel}
            loading={busy}
            disabled={!text.trim() || text === initial}
            onPress={() => void save()}
            style={{ flex: 1 }}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  actions: {
    flexDirection: 'row',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    borderTopWidth: 1,
    borderColor: colors.line,
  },
});
