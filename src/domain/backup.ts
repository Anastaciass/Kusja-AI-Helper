import { z } from 'zod';
import type { BackupData } from '../db/repositories';

const localized = z.object({
  en: z.string(),
  ru: z.string(),
});

const activitySchema = z.object({
  id: z.string().min(1),
  name: localized,
  chip: localized,
  icon: z.string().nullable(),
  type: z.enum(['static', 'localRandom', 'ai']),
  staticText: localized.nullable(),
  aiCategory: z
    .enum(['drawing', 'telegram', 'learn', 'podcast', 'psychology', 'design', 'art', 'custom'])
    .nullable(),
  aiInstructions: z.string(),
  enabled: z.boolean(),
  sortOrder: z.number().int(),
  builtIn: z.boolean(),
  alternatives: z.array(
    z.object({
      id: z.string().min(1),
      text: localized,
      sortOrder: z.number().int(),
    }),
  ),
});

const completionSchema = z.object({
  id: z.string().min(1),
  activityId: z.string().nullable(),
  activityName: z.string(),
  icon: z.string().nullable(),
  title: z.string(),
  description: z.string(),
  researchQuestions: z.array(z.string()),
  source: z.enum(['static', 'localRandom', 'ai', 'offline']),
  language: z.enum(['en', 'ru']),
  completedAt: z.string().min(4),
});

const generationSchema = z.object({
  id: z.string().min(1),
  activityId: z.string().min(1),
  title: z.string(),
  language: z.enum(['en', 'ru']),
  source: z.enum(['static', 'localRandom', 'ai', 'offline']),
  createdAt: z.string().min(4),
});

export const backupSchema = z.object({
  format: z.literal('kusja-backup'),
  version: z.literal(1),
  exportedAt: z.string().min(4),
  activities: z.array(activitySchema),
  completions: z.array(completionSchema),
  generationHistory: z.array(generationSchema),
  settings: z.object({
    language: z.enum(['en', 'ru']),
    soundEnabled: z.boolean(),
    hapticsEnabled: z.boolean(),
    shakeEnabled: z.boolean(),
    reducedMotion: z.boolean(),
    mistralFallback: z.boolean(),
    lastActivityId: z.string().nullable().optional(),
  }),
});

export function parseBackup(input: unknown): BackupData {
  const parsed = backupSchema.parse(input);
  return {
    ...parsed,
    settings: {
      ...parsed.settings,
      lastActivityId: parsed.settings.lastActivityId ?? null,
    },
  };
}
