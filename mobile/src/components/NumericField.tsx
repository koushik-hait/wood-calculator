import { StyleSheet, Text, TextInput, View } from 'react-native';
import { RADIUS, SPACING, type ThemeColors } from '../theme';

interface NumericFieldProps {
  label?: string;
  accessibilityLabel?: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  unit?: string;
  placeholder?: string;
  error?: string;
  keyboardType?: 'decimal-pad' | 'number-pad';
  colors: ThemeColors;
  testID?: string;
}

/** Labeled numeric text input with optional unit suffix and inline validation error message. */
export function NumericField({
  label,
  accessibilityLabel,
  value,
  onChangeText,
  onBlur,
  unit,
  placeholder = '0',
  error,
  keyboardType = 'decimal-pad',
  colors,
  testID,
}: NumericFieldProps) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text> : null}
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
          },
        ]}
      >
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType={keyboardType}
          returnKeyType="done"
          accessibilityLabel={accessibilityLabel ?? label ?? placeholder}
          style={[styles.input, { color: colors.text }]}
        />
        {unit ? <Text style={[styles.unit, { color: colors.textMuted }]}>{unit}</Text> : null}
      </View>
      {error ? (
        <Text style={[styles.errorText, { color: colors.danger }]} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: RADIUS.sm,
    minHeight: 48,
    paddingHorizontal: SPACING.md,
  },
  input: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    paddingVertical: SPACING.sm,
  },
  unit: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: SPACING.xs,
  },
  errorText: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
});
