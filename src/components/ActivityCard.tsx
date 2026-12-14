import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { IdeaCard } from '../domain/types';
import type { Dictionary } from '../i18n/dictionary';
import { cardShadow, colors, fonts } from '../theme/theme';
import { ActivityIcon } from './icons';

export function ActivityCard({
  card,
  t,
  onDone,
  onAnotherIdea,
  onAnotherActivity,
  onOpenLink,
}: {
  card: IdeaCard;
  t: Dictionary;
  onDone: () => void;
  onAnotherIdea: () => void;
  onAnotherActivity: () => void;
  onOpenLink: () => void;
}) {
  const sourceChip = card.source === 'offline' ? t.offlineChip : card.source === 'ai' ? t.aiChip : null;
  return (
    <View style={styles.card}>
      <View style={styles.chips}>
        <View style={styles.chipSolid}>
          <ActivityIcon name={card.icon} color={colors.raspberry} size={14} />
          <Text style={styles.chipSolidText}>{card.chip}</Text>
        </View>
        {sourceChip ? (
          <View style={styles.chipGhost}>
            <Text style={styles.chipGhostText}>{sourceChip}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.title}>{card.title}</Text>
      {card.description ? <Text style={styles.body}>{card.description}</Text> : null}
      {card.researchQuestions.map((question) => (
        <Text key={question} style={styles.question}>
          {question}
        </Text>
      ))}
      {card.appleUrl ? (
        <Pressable onPress={onOpenLink} accessibilityRole="link">
          <Text style={styles.link}>{t.openPodcast}</Text>
        </Pressable>
      ) : null}
      <Pressable style={styles.done} onPress={onDone} accessibilityRole="button">
        <ActivityIcon name="Check" color={colors.raspberry} size={18} weight="bold" />
        <Text style={styles.doneText}>{t.done}</Text>
      </Pressable>
      <View style={styles.row}>
        {card.canRefreshIdea ? (
          <Pressable style={styles.secondary} onPress={onAnotherIdea} accessibilityRole="button">
            <ActivityIcon name="Sparkle" color={colors.milk} size={16} />
            <Text style={styles.secondaryText}>{t.anotherIdea}</Text>
          </Pressable>
        ) : null}
        <Pressable style={styles.secondary} onPress={onAnotherActivity} accessibilityRole="button">
          <ActivityIcon name="ArrowsClockwise" color={colors.milk} size={16} />
          <Text style={styles.secondaryText}>{t.anotherActivity}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.raspberry,
    borderRadius: 28,
    padding: 18,
    gap: 12,
    ...cardShadow,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipSolid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.milk,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSolidText: {
    color: colors.raspberry,
    fontFamily: fonts.uiSemi,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  chipGhost: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,254,245,0.22)',
  },
  chipGhostText: {
    color: colors.milk,
    fontFamily: fonts.uiSemi,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  title: {
    color: colors.milk,
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 36,
  },
  body: {
    color: colors.milk,
    fontFamily: fonts.ui,
    fontSize: 16,
    lineHeight: 22,
  },
  question: {
    color: colors.milk,
    fontFamily: fonts.uiMedium,
    fontSize: 15,
    lineHeight: 21,
  },
  link: {
    color: colors.milk,
    fontFamily: fonts.uiSemi,
    textDecorationLine: 'underline',
    fontSize: 15,
  },
  done: {
    marginTop: 4,
    backgroundColor: colors.milk,
    borderRadius: 999,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  doneText: { color: colors.raspberry, fontFamily: fonts.uiSemi, fontSize: 17 },
  row: { flexDirection: 'row', gap: 10 },
  secondary: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,254,245,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
  },
  secondaryText: { color: colors.milk, fontFamily: fonts.uiSemi, fontSize: 14 },
});
