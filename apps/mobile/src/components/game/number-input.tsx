import { StyleSheet, TextInput } from 'react-native';
import { colors, fonts, minTouchTarget, palette, radii } from '@/lib/theme';

/** Campo de número compacto, com rótulo só para o leitor de tela (o nome já está ao lado). */
export function NumberInput({
  label,
  value,
  onChangeText,
  onEndEditing,
  placeholder = '0',
  invalid = false,
  width = 64,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onEndEditing?: () => void;
  placeholder?: string;
  invalid?: boolean;
  width?: number;
}) {
  return (
    <TextInput
      accessibilityLabel={label}
      // `numeric` (e não `number-pad`) porque a iniciativa pode ser negativa.
      keyboardType="numeric"
      maxLength={7}
      selectTextOnFocus
      value={value}
      onChangeText={onChangeText}
      onEndEditing={onEndEditing}
      placeholder={placeholder}
      placeholderTextColor={colors.fgSubtle}
      selectionColor={palette.wine[400]}
      style={[styles.input, { width }, invalid && { borderColor: colors.danger }]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    height: minTouchTarget,
    textAlign: 'center',
    color: colors.fg,
    fontFamily: fonts.sansMedium,
    fontSize: 16,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radii.md,
    backgroundColor: colors.sunken,
  },
});
