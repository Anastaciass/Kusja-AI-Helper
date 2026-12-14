import type { AiCategory } from '../../domain/types';
import { artIdeas } from './art';
import { customOfflineIdeas } from './custom';
import { designIdeas } from './design';
import { drawingIdeas } from './drawing';
import { learnIdeas } from './learn';
import { psychologyIdeas } from './psychology';
import { telegramIdeas } from './telegram';
import type { OfflineIdea } from './types';

const catalogs: Record<Exclude<AiCategory, 'podcast' | 'custom'>, OfflineIdea[]> = {
  drawing: drawingIdeas,
  telegram: telegramIdeas,
  learn: learnIdeas,
  psychology: psychologyIdeas,
  design: designIdeas,
  art: artIdeas,
};

export function catalogFor(category: AiCategory): OfflineIdea[] {
  if (category === 'podcast') return [];
  if (category === 'custom') return customOfflineIdeas;
  return catalogs[category];
}

export { customOfflineIdeas };
export type { OfflineIdea };
