import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../app/AppProvider';
import { ACTIVITY_ICON_NAMES, ActivityIcon } from '../components/icons';
import { draftIssue, normalizeDraft } from '../domain/draft';
import { createId } from '../domain/id';
import type { Activity, ActivityType } from '../domain/types';
import type { RootParamList } from '../navigation/types';
import { colors, fonts } from '../theme/theme';

export function EditorScreen() {
  const app = useApp();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootParamList, 'Editor'>>();
  const insets = useSafeAreaInsets();
  const existing = app.activities.find((item) => item.id === route.params.id);
  const isNew = !existing;
  const [draft, setDraft] = useState<Activity>(
    existing ?? {
      id: createId(),
      name: { en: '', ru: '' },
      chip: { en: '', ru: '' },
      icon: 'Sparkle',
      type: 'static',
      staticText: { en: '', ru: '' },
      aiCategory: 'custom',
      aiInstructions: '',
      enabled: true,
      sortOrder: 0,
      builtIn: false,
      alternatives: [],
    },
  );
  const [issue, setIssue] = useState<string | null>(null);
  const { t } = app;

  const setType = (type: ActivityType) => {
    setDraft((current) => ({
      ...current,
      type,
      aiCategory: type === 'ai' ? current.aiCategory ?? 'custom' : current.aiCategory,
      staticText: current.staticText ?? { en: '', ru: '' },
    }));
  };

  const save = async () => {
    const problem = draftIssue(draft, app.settings.language);
    if (problem) {
      const message = { name: t.issueName, static: t.issueStatic, alternatives: t.issueAlternatives, instructions: t.issueInstructions }[problem];
      setIssue(message);
      return;
    }
    await app.saveOne(normalizeDraft(draft), isNew);
    navigation.goBack();
  };

  const remove = () => {
    Alert.alert(t.deleteActivityTitle, t.deleteActivityBody, [
      { text: t.back, style: 'cancel' },
      {
        text: t.delete,
        style: 'destructive',
        onPress: () => {
          void app.removeActivity(draft.id).then(() => navigation.goBack());
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32, paddingHorizontal: 18 }}>
      <Pressable onPress={() => navigation.goBack()} accessibilityLabel={t.back}>
        <ActivityIcon name="CaretLeft" color={colors.raspberry} />
      </Pressable>
      <Text style={styles.title}>{isNew ? t.editorNew : t.editorEdit}</Text>
      <Field label={t.nameEn} value={draft.name.en} onChangeText={(en) => setDraft({ ...draft, name: { ...draft.name, en } })} />
      <Field label={t.nameRu} value={draft.name.ru} onChangeText={(ru) => setDraft({ ...draft, name: { ...draft.name, ru } })} />
      <Field label={t.chipEn} value={draft.chip.en} onChangeText={(en) => setDraft({ ...draft, chip: { ...draft.chip, en } })} />
      <Field label={t.chipRu} value={draft.chip.ru} onChangeText={(ru) => setDraft({ ...draft, chip: { ...draft.chip, ru } })} />
      <Text style={styles.label}>{t.typeLabel}</Text>
      <View style={styles.types}>
        {(['static', 'localRandom', 'ai'] as const).map((type) => (
          <Pressable key={type} style={[styles.type, draft.type === type && styles.typeOn]} onPress={() => setType(type)}>
            <Text style={[styles.typeText, draft.type === type && styles.typeTextOn]}>
              {type === 'static' ? t.typeStatic : type === 'localRandom' ? t.typeRandom : t.typeAi}
            </Text>
          </Pressable>
        ))}
      </View>
      {draft.type === 'static' ? (
        <>
          <Field label={t.staticEn} value={draft.staticText?.en ?? ''} onChangeText={(en) => setDraft({ ...draft, staticText: { en, ru: draft.staticText?.ru ?? '' } })} multiline />
          <Field label={t.staticRu} value={draft.staticText?.ru ?? ''} onChangeText={(ru) => setDraft({ ...draft, staticText: { en: draft.staticText?.en ?? '', ru } })} multiline />
        </>
      ) : null}
      {draft.type === 'localRandom' ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>{t.alternatives}</Text>
          {draft.alternatives.map((alternative, index) => (
            <View key={alternative.id} style={styles.alt}>
              <Field label={t.staticEn} value={alternative.text.en} onChangeText={(en) => {
                const alternatives = draft.alternatives.slice();
                const current = alternatives[index];
                if (!current) return;
                alternatives[index] = { ...current, text: { ...current.text, en } };
                setDraft({ ...draft, alternatives });
              }} />
              <Field label={t.staticRu} value={alternative.text.ru} onChangeText={(ru) => {
                const alternatives = draft.alternatives.slice();
                const current = alternatives[index];
                if (!current) return;
                alternatives[index] = { ...current, text: { ...current.text, ru } };
                setDraft({ ...draft, alternatives });
              }} />
              <Pressable onPress={() => setDraft({ ...draft, alternatives: draft.alternatives.filter((item) => item.id !== alternative.id) })}>
                <Text style={styles.delete}>{t.delete}</Text>
              </Pressable>
            </View>
          ))}
          <Pressable onPress={() => setDraft({ ...draft, alternatives: [...draft.alternatives, { id: createId(), sortOrder: draft.alternatives.length, text: { en: '', ru: '' } }] })}>
            <Text style={styles.link}>{t.addAlternative}</Text>
          </Pressable>
        </View>
      ) : null}
      {draft.type === 'ai' ? (
        <>
          <Text style={styles.help}>{draft.aiCategory && draft.aiCategory !== 'custom' ? t.builtInAiHelp : t.instructionsHelp}</Text>
          <Field label={t.instructions} value={draft.aiInstructions} onChangeText={(aiInstructions) => setDraft({ ...draft, aiInstructions })} multiline />
        </>
      ) : null}
      <Text style={styles.label}>{t.icon}</Text>
      <View style={styles.icons}>
        {ACTIVITY_ICON_NAMES.map((name) => (
          <Pressable key={name} style={[styles.icon, draft.icon === name && styles.iconOn]} onPress={() => setDraft({ ...draft, icon: name })}>
            <ActivityIcon name={name} color={colors.raspberry} size={20} />
          </Pressable>
        ))}
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.label}>{t.enabled}</Text>
        <Switch value={draft.enabled} onValueChange={(enabled) => setDraft({ ...draft, enabled })} trackColor={{ true: colors.raspberry, false: colors.mousse }} thumbColor={colors.milk} />
      </View>
      {issue ? <Text style={styles.issue}>{issue}</Text> : null}
      <Pressable style={styles.save} onPress={() => void save()}>
        <Text style={styles.saveText}>{t.save}</Text>
      </Pressable>
      {!isNew ? (
        <Pressable onPress={remove} style={styles.deleteButton}>
          <Text style={styles.delete}>{t.delete}</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

function Field({ label, value, onChangeText, multiline }: { label: string; value: string; onChangeText: (value: string) => void; multiline?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} multiline={multiline} style={[styles.input, multiline && styles.inputMulti]} placeholderTextColor={colors.deep} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { fontFamily: fonts.italic, fontSize: 36, color: colors.raspberry, marginVertical: 12 },
  label: { fontFamily: fonts.uiMedium, color: colors.deep, marginTop: 12 },
  input: {
    backgroundColor: colors.milk,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.ui,
    color: colors.ink,
    fontSize: 16,
  },
  inputMulti: { minHeight: 80, textAlignVertical: 'top' },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  type: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.milk },
  typeOn: { backgroundColor: colors.raspberry },
  typeText: { fontFamily: fonts.uiMedium, color: colors.raspberry },
  typeTextOn: { color: colors.milk },
  help: { fontFamily: fonts.ui, color: colors.deep, marginTop: 12 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.milk, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: colors.tint },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  save: { marginTop: 18, backgroundColor: colors.raspberry, borderRadius: 999, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: colors.milk, fontFamily: fonts.uiSemi, fontSize: 17 },
  issue: { color: colors.raspberry, fontFamily: fonts.uiMedium, marginTop: 8 },
  link: { color: colors.raspberry, fontFamily: fonts.uiSemi, marginTop: 8 },
  delete: { color: colors.deep, fontFamily: fonts.uiSemi },
  deleteButton: { alignItems: 'center', marginTop: 16 },
  alt: { gap: 4, paddingVertical: 8 },
});
