import { type ComponentRef, type Ref, useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { color, font, radius, space } from '@/theme';

import { Icon } from './Icon';
import { Txt } from './Txt';

type Props = Omit<TextInputProps, 'ref'> & { label: string; error?: string; hint?: string; flex?: boolean; input?: Ref<ComponentRef<typeof TextInput>> };

export function Field({ label, error, hint, flex, input, multiline, style, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.wrap, flex && { flex: 1 }]}>
      <Txt v="label">{label}</Txt>
      <TextInput
        ref={input}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={color.skyText}
        selectionColor={color.ink}
        cursorColor={color.ink}
        maxFontSizeMultiplier={1.8}
        multiline={multiline}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, multiline && styles.multi, focused && styles.focused, !!error && styles.bad, style]}
      />
      {error ? (
        <View style={styles.error} accessibilityLiveRegion="polite">
          <Icon name="alert-circle" size={16} c="error" />
          <Txt v="small" c="error" style={{ flex: 1 }}>{error}</Txt>
        </View>
      ) : hint ? (
        <Txt v="small" c="skyText">{hint}</Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  input: {
    minHeight: 54, borderRadius: radius.field, borderWidth: 2, borderColor: color.white, backgroundColor: color.white,
    paddingHorizontal: 14, paddingVertical: space.m, fontFamily: font.medium, fontSize: 16, color: color.ink,
    outlineWidth: 0,
  },
  multi: { minHeight: 112, textAlignVertical: 'top' },
  focused: { borderColor: color.ink },
  bad: { borderColor: color.error },
  error: { flexDirection: 'row', gap: 6, alignItems: 'center' },
});
