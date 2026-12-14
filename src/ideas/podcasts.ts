import { z } from 'zod';
import raw from '../data/podcasts.verified.json';

const showSchema = z.object({
  collectionId: z.number().int().positive(),
  collectionName: z.string().min(1),
  artistName: z.string(),
  feedUrl: z.string().startsWith('https://').nullable(),
  collectionViewUrl: z.string().startsWith('https://'),
  language: z.enum(['en', 'ru']),
  blurb: z.object({
    en: z.string().min(1),
    ru: z.string().min(1),
  }),
});

const catalogSchema = z.object({
  source: z.string(),
  verifiedAt: z.string(),
  shows: z.array(showSchema).min(8),
});

export type VerifiedShow = z.infer<typeof showSchema>;

export const podcastCatalog: VerifiedShow[] = catalogSchema.parse(raw).shows;
