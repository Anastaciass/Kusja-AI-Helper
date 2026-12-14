import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Text, View } from 'react-native';
import { colors, fonts } from '../theme/theme';
import { dictionaryFor, type Dictionary } from '../i18n/dictionary';
import { createId } from '../domain/id';
import type { Activity, Completion, IdeaCard, Language, Settings } from '../domain/types';
import { openAppDatabase } from '../db/expoDatabase';
import {
  addCompletion,
  addGeneration,
  deleteActivity,
  deleteCompletion,
  ensureLanguage,
  exportData,
  importData,
  listActivities,
  listCompletions,
  nextSortOrder,
  readSettings,
  recentTitles,
  restoreDefaultActivities,
  saveActivity,
  seedIfNeeded,
  writeSettings,
  type BackupData,
} from '../db/repositories';
import type { SqlDb } from '../db/sql';

type AppModel = {
  ready: boolean;
  error: boolean;
  activities: Activity[];
  completions: Completion[];
  settings: Settings;
  t: Dictionary;
  reducedMotion: boolean;
  reload: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  saveOne: (activity: Activity, isNew: boolean) => Promise<void>;
  removeActivity: (id: string) => Promise<void>;
  restoreDefaults: () => Promise<void>;
  rememberCompletion: (card: IdeaCard) => Promise<void>;
  removeCompletion: (id: string) => Promise<void>;
  rememberGeneration: (card: IdeaCard) => Promise<void>;
  titlesFor: (activityId: string) => Promise<string[]>;
  exportNow: () => Promise<BackupData>;
  importNow: (data: BackupData) => Promise<void>;
};

const AppContext = createContext<AppModel | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<SqlDb | null>(null);
  const [error, setError] = useState(false);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [completions, setCompletions] = useState<Completion[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [systemReduced, setSystemReduced] = useState(false);

  const reloadFrom = useCallback(async (database: SqlDb) => {
    const [nextActivities, nextCompletions, nextSettings] = await Promise.all([
      listActivities(database),
      listCompletions(database),
      readSettings(database),
    ]);
    setActivities(nextActivities);
    setCompletions(nextCompletions);
    setSettings(nextSettings);
  }, []);

  useEffect(() => {
    let cancelled = false;
    openAppDatabase()
      .then(async (database) => {
        await seedIfNeeded(database);
        const code = getLocales()[0]?.languageCode;
        const device: Language = code === 'ru' ? 'ru' : 'en';
        await ensureLanguage(database, device);
        if (cancelled) return;
        setDb(database);
        await reloadFrom(database);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadFrom]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setSystemReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReduced);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const reload = useCallback(async () => {
    if (db) await reloadFrom(db);
  }, [db, reloadFrom]);

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      if (!db || !settings) return;
      const next = { ...settings, ...patch };
      await writeSettings(db, next);
      setSettings(next);
    },
    [db, settings],
  );

  const value = useMemo<AppModel | null>(() => {
    if (!db || !settings) return null;
    const t = dictionaryFor(settings.language);
    return {
      ready: true,
      error: false,
      activities,
      completions,
      settings,
      t,
      reducedMotion: settings.reducedMotion || systemReduced,
      reload,
      updateSettings,
      async saveOne(activity, isNew) {
        const sortOrder = isNew ? await nextSortOrder(db) : activity.sortOrder;
        await saveActivity(db, { ...activity, sortOrder });
        await reloadFrom(db);
      },
      async removeActivity(id) {
        await deleteActivity(db, id);
        await reloadFrom(db);
      },
      async restoreDefaults() {
        await restoreDefaultActivities(db);
        await reloadFrom(db);
      },
      async rememberCompletion(card) {
        await addCompletion(db, {
          id: createId(),
          activityId: card.activityId,
          activityName: card.activityName,
          icon: card.icon,
          title: card.title,
          description: card.description,
          researchQuestions: card.researchQuestions,
          source: card.source,
          language: card.language,
          completedAt: new Date().toISOString(),
        });
        await reloadFrom(db);
      },
      async removeCompletion(id) {
        await deleteCompletion(db, id);
        await reloadFrom(db);
      },
      async rememberGeneration(card) {
        await addGeneration(db, {
          id: createId(),
          activityId: card.activityId,
          title: card.title,
          language: card.language,
          source: card.source,
          createdAt: new Date().toISOString(),
        });
      },
      titlesFor(activityId) {
        return recentTitles(db, activityId);
      },
      exportNow() {
        return exportData(db);
      },
      async importNow(data) {
        await importData(db, data);
        await reloadFrom(db);
      },
    };
  }, [activities, completions, db, reload, reloadFrom, settings, systemReduced, updateSettings]);

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ fontFamily: fonts.ui, color: colors.deep, textAlign: 'center' }}>
          Kusja could not open her notebook. / Куся не смогла открыть свою тетрадь.
        </Text>
      </View>
    );
  }
  if (!value) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppModel {
  const value = useContext(AppContext);
  if (!value) {
    throw new Error('useApp was called before kusja was ready.');
  }
  return value;
}

export function useOptionalApp(): AppModel | null {
  return useContext(AppContext);
}
