import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useApp } from '../app/AppProvider';
import { ActivityIcon } from '../components/icons';
import { parseBackup } from '../domain/backup';
import type { Dictionary } from '../i18n/dictionary';
import type { KeyTestResult } from '../ai/providers';
import { testGeminiKey, testMistralKey } from '../ai/providers';
import { clearAiKey, loadAiKeys, saveAiKey } from '../secure/keys';
import { colors, fonts } from '../theme/theme';

function messageFor(result: KeyTestResult, t: Dictionary): string {
  if (result.ok) return result.limited ? t.testLimited : t.testOk;
  if (result.reason === 'empty') return t.testEmpty;
  if (result.reason === 'invalid') return t.testInvalid;
  if (result.reason === 'payment') return t.testPayment;
  if (result.reason === 'not-found') return t.testMissing;
  return t.testNetwork;
}

export function SettingsScreen() {
  const app = useApp();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { t, settings } = app;
  const [gemini, setGemini] = useState('');
  const [mistral, setMistral] = useState('');
  const [geminiNote, setGeminiNote] = useState('');
  const [mistralNote, setMistralNote] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    loadAiKeys().then((keys) => {
      setGemini(keys.gemini ?? '');
      setMistral(keys.mistral ?? '');
    });
  }, []);

  const shareBackup = async () => {
    const data = await app.exportNow();
    const file = new File(Paths.cache, 'kusja-backup.json');
    if (file.exists) file.delete();
    file.create();
    await file.write(JSON.stringify(data, null, 2));
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
    setNotice(t.backupShared);
  };

  const importBackup = async () => {
    const picked = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
    const uri = picked.canceled ? undefined : picked.assets[0]?.uri;
    if (!uri) return;
    Alert.alert(t.importTitle, t.importBody, [
      { text: t.back, style: 'cancel' },
      {
        text: t.importData,
        onPress: () => {
          void (async () => {
            try {
              const file = new File(uri);
              const parsed = parseBackup(JSON.parse(await file.text()));
              await app.importNow(parsed);
            } catch {
              setNotice(t.importFailed);
            }
          })();
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 18 }}>
      <Pressable onPress={() => navigation.goBack()} accessibilityLabel={t.back}>
        <ActivityIcon name="CaretLeft" color={colors.raspberry} />
      </Pressable>
      <Text style={styles.title}>{t.settings}</Text>
      <Text style={styles.label}>{t.language}</Text>
      <View style={styles.row}>
        <Choice label={t.english} on={settings.language === 'en'} onPress={() => void app.updateSettings({ language: 'en' })} />
        <Choice label={t.russian} on={settings.language === 'ru'} onPress={() => void app.updateSettings({ language: 'ru' })} />
      </View>
      <Toggle label={t.sound} help={t.soundHelp} value={settings.soundEnabled} onChange={(soundEnabled) => void app.updateSettings({ soundEnabled })} />
      <Toggle label={t.haptics} value={settings.hapticsEnabled} onChange={(hapticsEnabled) => void app.updateSettings({ hapticsEnabled })} />
      <Toggle label={t.shake} help={t.shakeHelp} value={settings.shakeEnabled} onChange={(shakeEnabled) => void app.updateSettings({ shakeEnabled })} />
      <Toggle label={t.reduceMotion} help={t.reduceMotionHelp} value={settings.reducedMotion} onChange={(reducedMotion) => void app.updateSettings({ reducedMotion })} />

      <Text style={styles.section}>{t.gemini}</Text>
      <Text style={styles.help}>{t.geminiHelp}</Text>
      <TextInput value={gemini} onChangeText={setGemini} secureTextEntry autoCapitalize="none" autoCorrect={false} style={styles.input} />
      <View style={styles.row}>
        <SmallButton label={t.saveKey} onPress={() => void saveAiKey('gemini', gemini)} />
        <SmallButton label={t.testKey} onPress={() => void testGeminiKey(gemini).then((result) => setGeminiNote(messageFor(result, t)))} />
        <SmallButton label={t.clearKey} onPress={() => { setGemini(''); void clearAiKey('gemini'); }} />
      </View>
      {geminiNote ? <Text style={styles.note}>{geminiNote}</Text> : null}

      <Text style={styles.section}>{t.mistral}</Text>
      <Text style={styles.help}>{t.mistralHelp}</Text>
      <TextInput value={mistral} onChangeText={setMistral} secureTextEntry autoCapitalize="none" autoCorrect={false} style={styles.input} />
      <View style={styles.row}>
        <SmallButton label={t.saveKey} onPress={() => void saveAiKey('mistral', mistral)} />
        <SmallButton label={t.testKey} onPress={() => void testMistralKey(mistral).then((result) => setMistralNote(messageFor(result, t)))} />
        <SmallButton label={t.clearKey} onPress={() => { setMistral(''); void clearAiKey('mistral'); }} />
      </View>
      {mistralNote ? <Text style={styles.note}>{mistralNote}</Text> : null}
      <Toggle
        label={settings.language === 'ru' ? 'Запасной Mistral' : 'Mistral fallback'}
        help={settings.language === 'ru' ? 'Нужен платный план. Куся не вызывает Mistral, пока это выключено.' : 'Needs a paid plan. Kusja does not call Mistral while this is off.'}
        value={settings.mistralFallback}
        onChange={(mistralFallback) => void app.updateSettings({ mistralFallback })}
      />

      <Pressable style={styles.wide} onPress={() => void shareBackup()}><Text style={styles.wideText}>{t.exportData}</Text></Pressable>
      <Pressable style={styles.wideGhost} onPress={() => void importBackup()}><Text style={styles.ghostText}>{t.importData}</Text></Pressable>
      {notice ? <Text style={styles.note}>{notice}</Text> : null}
      <Text style={styles.about}>{t.about}</Text>
    </ScrollView>
  );
}

function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.choice, on && styles.choiceOn]} onPress={onPress}>
      <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Toggle({ label, help, value, onChange }: { label: string; help?: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {help ? <Text style={styles.help}>{help}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.raspberry, false: colors.mousse }} thumbColor={colors.milk} />
    </View>
  );
}

function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.small} onPress={onPress}>
      <Text style={styles.smallText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  title: { fontFamily: fonts.italic, fontSize: 40, color: colors.raspberry, marginVertical: 12 },
  label: { fontFamily: fonts.uiSemi, color: colors.ink, marginTop: 8 },
  section: { fontFamily: fonts.uiSemi, color: colors.ink, fontSize: 18, marginTop: 22 },
  help: { fontFamily: fonts.ui, color: colors.deep, marginTop: 4, lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  choice: { borderRadius: 999, backgroundColor: colors.milk, paddingHorizontal: 14, paddingVertical: 8 },
  choiceOn: { backgroundColor: colors.raspberry },
  choiceText: { fontFamily: fonts.uiMedium, color: colors.raspberry },
  choiceTextOn: { color: colors.milk },
  toggle: { flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 16 },
  toggleLabel: { fontFamily: fonts.uiSemi, color: colors.ink, fontSize: 16 },
  input: {
    marginTop: 8,
    backgroundColor: colors.milk,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.ui,
    color: colors.ink,
  },
  small: { backgroundColor: colors.milk, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  smallText: { fontFamily: fonts.uiMedium, color: colors.raspberry },
  note: { marginTop: 8, fontFamily: fonts.ui, color: colors.deep },
  wide: { marginTop: 24, backgroundColor: colors.raspberry, borderRadius: 999, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  wideText: { color: colors.milk, fontFamily: fonts.uiSemi, fontSize: 16 },
  wideGhost: { marginTop: 10, borderRadius: 999, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.raspberry },
  ghostText: { color: colors.raspberry, fontFamily: fonts.uiSemi, fontSize: 16 },
  about: { marginTop: 18, fontFamily: fonts.ui, color: colors.deep, lineHeight: 20 },
});
