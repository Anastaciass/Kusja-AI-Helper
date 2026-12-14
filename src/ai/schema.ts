import { z } from 'zod';
import type { Language } from '../domain/types';
import { hasBlockedClaim } from './guard';

const metadataSchema = z
  .object({
    subject: z.string().max(160).optional(),
    composition: z.string().max(200).optional(),
    technique: z.string().max(200).optional(),
    difficulty: z.string().max(60).optional(),
    topic: z.string().max(200).optional(),
    angle: z.string().max(400).optional(),
    artist: z.string().max(160).optional(),
    work: z.string().max(200).optional(),
    client: z.string().max(200).optional(),
    audience: z.string().max(240).optional(),
    direction: z.string().max(300).optional(),
    deliverable: z.string().max(240).optional(),
  })
  .partial();

export const ideaResponseSchema = z.object({
  categoryId: z.string().trim().min(1).max(40),
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(3).max(900),
  researchQuestions: z.array(z.string().trim().min(3).max(240)).max(3).optional(),
  metadata: metadataSchema.optional(),
  language: z.enum(['en', 'ru']),
});

export type IdeaResponse = z.infer<typeof ideaResponseSchema>;

export const podcastSuggestionSchema = z.object({
  categoryId: z.string().optional(),
  searchQuery: z.string().trim().min(2).max(140),
  language: z.enum(['en', 'ru']).optional(),
});

export const ideaJsonSchema = {
  type: 'object',
  properties: {
    categoryId: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    researchQuestions: { type: 'array', items: { type: 'string' } },
    metadata: {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        composition: { type: 'string' },
        technique: { type: 'string' },
        difficulty: { type: 'string' },
        topic: { type: 'string' },
        angle: { type: 'string' },
        artist: { type: 'string' },
        work: { type: 'string' },
        client: { type: 'string' },
        audience: { type: 'string' },
        direction: { type: 'string' },
        deliverable: { type: 'string' },
      },
    },
    language: { type: 'string', enum: ['en', 'ru'] },
  },
  required: ['categoryId', 'title', 'description', 'language'],
} as const;

export const podcastJsonSchema = {
  type: 'object',
  properties: {
    categoryId: { type: 'string' },
    searchQuery: { type: 'string' },
    language: { type: 'string', enum: ['en', 'ru'] },
  },
  required: ['categoryId', 'searchQuery', 'language'],
} as const;

export type AcceptedIdea = {
  title: string;
  description: string;
  researchQuestions: string[];
};

export function parseModelIdea(
  raw: unknown,
  expected: { categoryId: string; language: Language; strictCategory: boolean },
): AcceptedIdea | null {
  const parsed = ideaResponseSchema.safeParse(raw);
  if (!parsed.success) return null;
  if (parsed.data.language !== expected.language) return null;
  if (expected.strictCategory && parsed.data.categoryId !== expected.categoryId) return null;
  const questions = (parsed.data.researchQuestions ?? []).map((item) => item.trim()).filter(Boolean);
  const blob = [parsed.data.title, parsed.data.description, ...questions].join('\n');
  if (hasBlockedClaim(blob)) return null;
  return {
    title: parsed.data.title.trim(),
    description: parsed.data.description.trim(),
    researchQuestions: questions.slice(0, 3),
  };
}

export function parsePodcastQuery(raw: unknown): string | null {
  const direct = podcastSuggestionSchema.safeParse(raw);
  if (direct.success) return direct.data.searchQuery.trim();
  const titled = z.object({ title: z.string().trim().min(2).max(140) }).safeParse(raw);
  if (titled.success) return titled.data.title.trim();
  return null;
}

export function parseJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const source = fenced?.[1] ?? trimmed;
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('The model did not return a JSON object.');
  }
  return JSON.parse(source.slice(start, end + 1)) as unknown;
}
