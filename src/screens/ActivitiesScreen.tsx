import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../app/AppProvider';
import { ActivityIcon } from '../components/icons';
import { pickLocale } from '../domain/types';
import type { RootParamList } from '../navigation/types';
import { colors, fonts, softShadow } from '../theme/theme';

export function ActivitiesScreen() {
  const app = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootParamList>>();
  const insets = useSafeAreaInsets();
  const { t, settings } = app;

  const restore = () => {
    Alert.alert(t.restoreTitle, t.restoreBody, [
      { text: t.back, style: 'cancel' },
      { text: t.restore, onPress: () => void app.restoreDefaults() },
    ]);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel={t.back}>
          <ActivityIcon name="CaretLeft" color={colors.raspberry} />
        </Pressable>
        <Pressable style={styles.round} onPress={() => navigation.navigate('Editor', {})} accessibilityLabel={t.add}>
          <ActivityIcon name="Plus" color={colors.raspberry} />
        </Pressable>
      </View>
      <Text style={styles.title}>{t.activities}</Text>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {app.activities.map((activity) => (
          <Pressable key={activity.id} style={styles.row} onPress={() => navigation.navigate('Editor', { id: activity.id })}>
            <View style={styles.iconWell}>
              <ActivityIcon name={activity.icon} color={colors.raspberry} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.name}>{pickLocale(activity.name, settings.language)}</Text>
              <Text style={styles.meta}>
                {activity.type === 'ai' ? t.typeAi : activity.type === 'localRandom' ? t.typeRandom : t.typeStatic}
              </Text>
            </View>
            <Switch
              value={activity.enabled}
              onValueChange={(enabled) => void app.saveOne({ ...activity, enabled }, false)}
              trackColor={{ true: colors.raspberry, false: colors.mousse }}
              thumbColor={colors.milk}
            />
          </Pressable>
        ))}
        <Pressable style={styles.restore} onPress={restore}>
          <Text style={styles.restoreText}>{t.restore}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 18 },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.milk,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  title: { fontFamily: fonts.italic, fontSize: 40, color: colors.raspberry, marginVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  iconWell: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.milk,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  name: { fontFamily: fonts.uiSemi, fontSize: 16, color: colors.ink },
  meta: { fontFamily: fonts.ui, fontSize: 13, color: colors.deep, marginTop: 2 },
  restore: { marginTop: 18, alignItems: 'center', padding: 12 },
  restoreText: { fontFamily: fonts.uiSemi, color: colors.raspberry, fontSize: 16 },
});
