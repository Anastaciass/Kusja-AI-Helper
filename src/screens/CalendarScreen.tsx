import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../app/AppProvider';
import { ActivityIcon } from '../components/icons';
import { buildMonthCells, completionsInMonth, completionsOnDay, dayKeyFromParts, dotCount, formatClock } from '../domain/calendar';
import { formatDayTitle } from '../i18n/dictionary';
import { colors, fonts, softShadow } from '../theme/theme';

export function CalendarScreen() {
  const app = useApp();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState(today.getDate());
  const { t } = app;

  const monthItems = useMemo(
    () => completionsInMonth(app.completions, cursor.year, cursor.month),
    [app.completions, cursor.month, cursor.year],
  );
  const cells = buildMonthCells(cursor.year, cursor.month);
  const selectedKey = dayKeyFromParts(cursor.year, cursor.month, selected);
  const dayItems = completionsOnDay(monthItems, selectedKey);
  const todayKey = dayKeyFromParts(today.getFullYear(), today.getMonth(), today.getDate());

  const shift = (delta: number) => {
    const next = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
    setSelected(1);
  };

  const remove = (id: string) => {
    Alert.alert(t.deleteCompletionTitle, t.deleteCompletionBody, [
      { text: t.back, style: 'cancel' },
      { text: t.delete, style: 'destructive', onPress: () => void app.removeCompletion(id) },
    ]);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel={t.back}>
          <ActivityIcon name="CaretLeft" color={colors.raspberry} />
        </Pressable>
        <View style={styles.monthNav}>
          <Pressable style={styles.round} onPress={() => shift(-1)} accessibilityLabel={t.back}>
            <ActivityIcon name="CaretLeft" color={colors.raspberry} />
          </Pressable>
          <Pressable style={styles.round} onPress={() => shift(1)} accessibilityLabel={t.add}>
            <ActivityIcon name="CaretRight" color={colors.raspberry} />
          </Pressable>
        </View>
      </View>
      <Text style={styles.month}>{t.months[cursor.month]} {cursor.year}</Text>
      <Text style={styles.count}>{t.moments(monthItems.length)}</Text>
      <View style={styles.weekdays}>
        {t.weekdayShort.map((label) => (
          <Text key={label} style={styles.weekday}>{label}</Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((day, index) => {
          if (!day) return <View key={`empty-${index}`} style={styles.cell} />;
          const key = dayKeyFromParts(cursor.year, cursor.month, day);
          const count = completionsOnDay(monthItems, key).length;
          const isSelected = day === selected;
          const isToday = key === todayKey;
          return (
            <Pressable key={key} style={styles.cell} onPress={() => setSelected(day)}>
              <View style={[styles.dayCircle, isSelected && styles.daySelected, isToday && !isSelected && styles.dayToday]}>
                <Text style={[styles.dayText, isSelected && styles.dayTextSelected]}>{day}</Text>
              </View>
              <View style={styles.dots}>
                {Array.from({ length: dotCount(count) }, (_, dot) => (
                  <View key={dot} style={[styles.dot, isSelected && styles.dotSelected]} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{formatDayTitle(cursor.year, cursor.month, selected, t)}</Text>
          <Text style={styles.sheetCount}>{t.doneCount(dayItems.length)}</Text>
        </View>
        <ScrollView>
          {dayItems.length === 0 ? <Text style={styles.empty}>{t.emptyDay}</Text> : null}
          {dayItems.map((item) => (
            <View key={item.id} style={styles.row}>
              <ActivityIcon name={item.icon} color={colors.raspberry} size={20} />
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{item.title}</Text>
              </View>
              <Text style={styles.time}>{formatClock(item.completedAt)}</Text>
              <Pressable onPress={() => remove(item.id)} accessibilityLabel={t.delete} hitSlop={8}>
                <ActivityIcon name="Trash" color={colors.deep} size={18} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 18 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  monthNav: { flexDirection: 'row', gap: 8 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.milk,
    alignItems: 'center',
    justifyContent: 'center',
    ...softShadow,
  },
  month: { marginTop: 18, fontFamily: fonts.italic, fontSize: 40, color: colors.raspberry },
  count: { marginTop: 4, fontFamily: fonts.ui, color: colors.deep, fontSize: 16 },
  weekdays: { flexDirection: 'row', marginTop: 18 },
  weekday: { flex: 1, textAlign: 'center', color: colors.raspberry, fontFamily: fonts.uiSemi, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', height: 58 },
  dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: colors.raspberry },
  dayToday: { borderWidth: 1.5, borderColor: colors.raspberry },
  dayText: { fontFamily: fonts.uiMedium, color: colors.ink, fontSize: 16 },
  dayTextSelected: { color: colors.milk },
  dots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 2 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.raspberry },
  dotSelected: { backgroundColor: colors.milk },
  sheet: {
    marginTop: 'auto',
    backgroundColor: colors.milk,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 18,
    maxHeight: '42%',
  },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 },
  sheetTitle: { fontFamily: fonts.italic, fontSize: 22, color: colors.raspberry, flex: 1 },
  sheetCount: { fontFamily: fonts.ui, color: colors.deep },
  empty: { fontFamily: fonts.ui, color: colors.deep, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rowText: { flex: 1 },
  rowTitle: { fontFamily: fonts.uiMedium, color: colors.ink, fontSize: 16 },
  time: { fontFamily: fonts.ui, color: colors.deep },
});
