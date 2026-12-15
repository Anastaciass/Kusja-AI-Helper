import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme/theme';

export function NotebookError({
  step,
  message,
  onRetry,
}: {
  step: string;
  message: string;
  onRetry: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.screen}>
      <Text style={styles.body}>Kusja could not open her notebook.</Text>
      <Text style={styles.body}>Куся не смогла открыть свою тетрадь.</Text>
      <Pressable style={styles.primary} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.primaryText}>Try again / Ещё раз</Text>
      </Pressable>
      <Pressable onPress={() => setOpen((value) => !value)} accessibilityRole="button">
        <Text style={styles.detailsToggle}>{open ? 'Hide details / Скрыть' : 'Details / Подробности'}</Text>
      </Pressable>
      {open ? (
        <Text selectable style={styles.detail}>
          {`${step}\n${message}`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  body: {
    fontFamily: fonts.ui,
    color: colors.deep,
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 26,
  },
  primary: {
    minHeight: 52,
    paddingHorizontal: 22,
    borderRadius: 26,
    backgroundColor: colors.raspberry,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    color: colors.milk,
    fontFamily: fonts.uiSemi,
    fontSize: 16,
  },
  detailsToggle: {
    color: colors.ink,
    fontFamily: fonts.uiMedium,
    fontSize: 14,
  },
  detail: {
    alignSelf: 'stretch',
    color: colors.ink,
    fontFamily: fonts.ui,
    fontSize: 13,
    lineHeight: 18,
  },
});
