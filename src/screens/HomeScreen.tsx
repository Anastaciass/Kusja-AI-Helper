import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useApp } from '../app/AppProvider';
import { ActivityCard } from '../components/ActivityCard';
import { ActivityIcon } from '../components/icons';
import { activeCharacterRenderer } from '../character/activeRenderer';
import { linePool, pickLine } from '../character/lines';
import type { CharacterState } from '../character/machine';
import { transition } from '../character/machine';
import { playCue } from '../character/sounds';
import { CELEBRATION_MS, DROWSY_MS, INACTIVITY_MS, TAP_REACTION_MS, WAKE_MS } from '../character/timing';
import { useShake } from '../character/useShake';
import { selectActivity } from '../domain/selectActivity';
import type { Activity, IdeaCard } from '../domain/types';
import { createIdea } from '../ideas/createIdea';
import type { RootParamList } from '../navigation/types';
import { loadAiKeys } from '../secure/keys';
import { colors, fonts, softShadow } from '../theme/theme';

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function HomeScreen() {
  const app = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootParamList>>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { t, settings, activities, reducedMotion } = app;
  const [phase, setPhase] = useState<CharacterState>('idle');
  const [card, setCard] = useState<IdeaCard | null>(null);
  const [speech, setSpeech] = useState(() => pickLine(linePool('idle', settings.language), null));
  const [allDisabled, setAllDisabled] = useState(false);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const request = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const activityRef = useRef<Activity | null>(null);
  const speechRef = useRef(speech);
  speechRef.current = speech;
  const poke = useRef(0);
  const [pokeCount, setPokeCount] = useState(0);

  const bump = () => setPokeCount((value) => value + 1);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setActive(next === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (phase === 'idle') {
      const pool = allDisabled ? linePool('allDisabled', settings.language) : linePool('idle', settings.language);
      setSpeech(pickLine(pool, speechRef.current));
    }
    if (phase === 'thinking' || phase === 'drowsy' || phase === 'sleeping') {
      setSpeech(pickLine(linePool(phase, settings.language), speechRef.current));
    }
  }, [allDisabled, settings.language, phase]);

  useEffect(() => {
    if (!focused || !active || phase !== 'idle') return;
    const timer = setTimeout(() => setPhase((current) => transition(current, 'inactive')), INACTIVITY_MS);
    return () => clearTimeout(timer);
  }, [active, focused, phase, pokeCount]);

  useEffect(() => {
    if (phase !== 'drowsy') return;
    const timer = setTimeout(() => setPhase((current) => transition(current, 'drowsy-elapsed')), DROWSY_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'wake') return;
    const timer = setTimeout(() => setPhase((current) => transition(current, 'wake-finished')), WAKE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'completed') return;
    const timer = setTimeout(() => {
      setPhase('idle');
      setSpeech(pickLine(linePool('idle', settings.language), speechRef.current));
    }, CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [phase, settings.language]);

  const feel = useCallback(
    async (kind: 'tap' | 'success' | 'wake') => {
      if (settings.soundEnabled) playCue(kind === 'success' ? 'done' : kind === 'wake' ? 'wake' : 'tap');
      if (!settings.hapticsEnabled) return;
      try {
        if (kind === 'success') await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        else await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch {
        // The simulator and some devices have no haptic motor.
      }
    },
    [settings.hapticsEnabled, settings.soundEnabled],
  );

  const generate = useCallback(
    async (mode: 'new' | 'another-idea' | 'another-activity', gesture: 'tap' | 'shake') => {
      bump();
      const id = ++request.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setAllDisabled(false);
      setPhase(gesture === 'shake' ? 'shake' : 'tap');
      void feel('tap');

      const previousId = mode === 'another-idea' ? null : activityRef.current?.id ?? settings.lastActivityId;
      const activity =
        mode === 'another-idea' && activityRef.current
          ? activityRef.current
          : selectActivity(activities, mode === 'another-activity' ? activityRef.current?.id ?? previousId : previousId);
      if (!activity) {
        if (request.current !== id) return;
        setCard(null);
        setPhase('idle');
        setAllDisabled(true);
        setSpeech(pickLine(linePool('allDisabled', settings.language), speechRef.current));
        return;
      }
      activityRef.current = activity;
      await app.updateSettings({ lastActivityId: activity.id });
      const recent = await app.titlesFor(activity.id);
      const keys = await loadAiKeys();
      const titles = mode === 'another-idea' && card ? [card.title, ...recent] : recent;
      try {
        const pending = createIdea({
          activity,
          language: settings.language,
          recentTitles: titles,
          geminiKey: keys.gemini,
          mistralKey: keys.mistral,
          allowMistral: settings.mistralFallback,
          signal: controller.signal,
        });
        let idea: IdeaCard;
        if (activity.type === 'ai') {
          const timer = setTimeout(() => {
            if (request.current === id) setPhase('thinking');
          }, TAP_REACTION_MS);
          idea = await pending;
          clearTimeout(timer);
        } else {
          const [resolved] = await Promise.all([pending, wait(TAP_REACTION_MS)]);
          idea = resolved;
        }
        keys.gemini = undefined;
        keys.mistral = undefined;
        if (request.current !== id) return;
        setCard(idea);
        setPhase('ideaFound');
        setSpeech(pickLine(linePool('ideaFound', settings.language), speechRef.current));
        if (settings.soundEnabled) playCue('idea');
        await app.rememberGeneration(idea);
      } catch {
        keys.gemini = undefined;
        keys.mistral = undefined;
        if (request.current !== id) return;
        setPhase('idle');
      }
    },
    [activities, app, card, feel, settings.language, settings.lastActivityId, settings.mistralFallback, settings.soundEnabled],
  );

  const onCharacterPress = useCallback(() => {
    bump();
    if (phase === 'sleeping' || phase === 'drowsy') {
      setPhase('wake');
      setSpeech(pickLine(linePool('wake', settings.language), speechRef.current));
      void feel('wake');
      return;
    }
    if (phase === 'ideaFound' || phase === 'thinking') return;
    if (phase === 'completed') {
      setPhase('idle');
      return;
    }
    void generate('new', 'tap');
  }, [feel, generate, phase, settings.language]);

  useShake(settings.shakeEnabled && focused && active, () => {
    void generate('new', 'shake');
  });

  const finish = async () => {
    if (!card) return;
    await app.rememberCompletion(card);
    setCard(null);
    setPhase('completed');
    setSpeech(pickLine(linePool('completed', settings.language), speechRef.current));
    void feel('success');
    bump();
  };

  const showFinder = phase === 'idle' || phase === 'wake';
  const compact = phase === 'ideaFound' && card;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.header}>
        <Text style={styles.wordmark}>kusja.</Text>
        <View style={styles.headerButtons}>
          <RoundButton label={t.activities} onPress={() => navigation.navigate('Activities')}>
            <ActivityIcon name="List" color={colors.raspberry} size={22} />
          </RoundButton>
          <RoundButton label={t.calendar} onPress={() => navigation.navigate('Calendar')}>
            <ActivityIcon name="CalendarBlank" color={colors.raspberry} size={22} />
          </RoundButton>
          <RoundButton label={t.settings} onPress={() => navigation.navigate('Settings')}>
            <ActivityIcon name="GearSix" color={colors.raspberry} size={22} />
          </RoundButton>
        </View>
      </View>

      <Text style={styles.speech}>{speech}</Text>

      <View style={styles.characterHit}>
        <activeCharacterRenderer.Renderer
          state={phase === 'thinking' ? 'thinking' : phase}
          reducedMotion={reducedMotion}
          paused={!active || !focused}
          size={compact ? 150 : 250}
          standInLabel={t.standIn}
          accessibilityLabel={t.standInA11y}
          modelAccessibilityLabel={t.characterA11y}
          onPress={onCharacterPress}
        />
      </View>

      {compact && card ? (
        <ActivityCard
          card={card}
          t={t}
          onDone={() => void finish()}
          onAnotherIdea={() => void generate('another-idea', 'tap')}
          onAnotherActivity={() => void generate('another-activity', 'tap')}
          onOpenLink={() => {
            if (card.appleUrl) void Linking.openURL(card.appleUrl);
          }}
        />
      ) : (
        <View style={styles.footer}>
          {showFinder && allDisabled ? (
            <>
              <Text style={styles.disabled}>{t.allDisabledBody}</Text>
              <Pressable style={styles.primary} onPress={() => navigation.navigate('Activities')}>
                <Text style={styles.primaryText}>{t.editActivities}</Text>
              </Pressable>
            </>
          ) : null}
          {showFinder && !allDisabled ? (
            <>
              <Pressable style={styles.primary} onPress={() => void generate('new', 'tap')} accessibilityRole="button">
                <ActivityIcon name="Sparkle" color={colors.milk} size={18} weight="fill" />
                <Text style={styles.primaryText}>{t.findSomething}</Text>
              </Pressable>
              <Text style={styles.hint}>{settings.shakeEnabled ? t.hintShake : t.hintTap}</Text>
            </>
          ) : null}
        </View>
      )}
    </View>
  );
}

function RoundButton({ children, onPress, label }: { children: ReactNode; onPress: () => void; label: string }) {
  return (
    <Pressable style={styles.round} onPress={onPress} accessibilityLabel={label} accessibilityRole="button">
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 22,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordmark: { fontFamily: fonts.italic, fontSize: 40, color: colors.raspberry },
  headerButtons: { flexDirection: 'row', gap: 10 },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.milk,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  speech: {
    marginTop: 28,
    textAlign: 'center',
    fontFamily: fonts.italic,
    fontSize: 26,
    lineHeight: 32,
    color: colors.deep,
    paddingHorizontal: 12,
  },
  characterHit: { alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  footer: { marginTop: 'auto', gap: 12 },
  primary: {
    minHeight: 64,
    borderRadius: 32,
    backgroundColor: colors.raspberry,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...softShadow,
  },
  primaryText: { color: colors.milk, fontFamily: fonts.uiSemi, fontSize: 18 },
  hint: { textAlign: 'center', color: colors.deep, fontFamily: fonts.uiMedium, fontSize: 15 },
  disabled: { textAlign: 'center', color: colors.deep, fontFamily: fonts.ui, fontSize: 16 },
});
