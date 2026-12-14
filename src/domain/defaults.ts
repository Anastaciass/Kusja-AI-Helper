import type { Activity, AiCategory, Localized } from './types';

/**
 * The 19 activities from the product notes. English static lines are exact.
 * There is no Cooking activity.
 */
function text(en: string, ru: string): Localized {
  return { en, ru };
}

function base(
  id: string,
  sortOrder: number,
  name: Localized,
  chip: Localized,
  icon: string,
  extra: Partial<Activity>,
): Activity {
  return {
    id,
    name,
    chip,
    icon,
    type: 'static',
    staticText: null,
    aiCategory: null,
    aiInstructions: '',
    enabled: true,
    sortOrder,
    builtIn: true,
    alternatives: [],
    ...extra,
  };
}

function staticActivity(
  id: string,
  sortOrder: number,
  name: Localized,
  chip: Localized,
  icon: string,
  body: Localized,
): Activity {
  return base(id, sortOrder, name, chip, icon, { type: 'static', staticText: body });
}

function aiActivity(
  id: string,
  sortOrder: number,
  name: Localized,
  chip: Localized,
  icon: string,
  category: AiCategory,
): Activity {
  return base(id, sortOrder, name, chip, icon, { type: 'ai', aiCategory: category });
}

export function createDefaultActivities(): Activity[] {
  const activities: Activity[] = [
    aiActivity('drawing', 1, text('Pencil drawing', 'Карандашный рисунок'), text('Drawing', 'Рисование'), 'PencilLine', 'drawing'),
    staticActivity(
      'painting',
      2,
      text('Painting', 'Живопись'),
      text('Painting', 'Живопись'),
      'PaintBrush',
      text('Continue working on your painting.', 'Продолжи работу над своей картиной.'),
    ),
    staticActivity(
      'sport',
      3,
      text('Sport', 'Спорт'),
      text('Sport', 'Спорт'),
      'PersonSimpleRun',
      text('Do some sport.', 'Позанимайся спортом.'),
    ),
    staticActivity(
      'reading',
      4,
      text('Reading', 'Чтение'),
      text('Reading', 'Чтение'),
      'BookOpen',
      text('Continue reading your book.', 'Продолжи читать свою книгу.'),
    ),
    aiActivity(
      'telegram',
      5,
      text('Telegram content creation', 'Контент для Telegram'),
      text('Telegram', 'Телеграм'),
      'PaperPlaneTilt',
      'telegram',
    ),
    base(
      'app-dev',
      6,
      text('Application development', 'Разработка приложения'),
      text('Apps', 'Приложения'),
      'DeviceMobile',
      {
        type: 'localRandom',
        alternatives: [
          {
            id: 'fitness-app',
            sortOrder: 0,
            text: text(
              'Continue working on your Fitness Application.',
              'Продолжи работу над своим фитнес-приложением.',
            ),
          },
          {
            id: 'tutoring-platform',
            sortOrder: 1,
            text: text(
              'Continue working on your Tutoring Platform.',
              'Продолжи работу над своей платформой для репетиторства.',
            ),
          },
        ],
      },
    ),
    aiActivity(
      'learn',
      7,
      text('Learn a new topic', 'Изучи новую тему'),
      text('Learn', 'Учёба'),
      'Lightbulb',
      'learn',
    ),
    aiActivity(
      'podcast',
      8,
      text('Listen to a podcast', 'Послушай подкаст'),
      text('Podcast', 'Подкаст'),
      'Headphones',
      'podcast',
    ),
    staticActivity(
      'cleaning',
      9,
      text('Cleaning', 'Уборка'),
      text('Cleaning', 'Уборка'),
      'Broom',
      text('Clean your space.', 'Прибери своё пространство.'),
    ),
    staticActivity(
      'self-care',
      10,
      text('Self-care', 'Забота о себе'),
      text('Self-care', 'Забота'),
      'Heart',
      text('Spend some time taking care of yourself.', 'Потрать немного времени на заботу о себе.'),
    ),
    staticActivity(
      'meditation',
      11,
      text('Meditation', 'Медитация'),
      text('Meditation', 'Медитация'),
      'FlowerLotus',
      text('Take a moment to meditate.', 'Удели немного времени медитации.'),
    ),
    staticActivity(
      'lego',
      12,
      text('LEGO', 'LEGO'),
      text('LEGO', 'LEGO'),
      'Cube',
      text('Spend some time building LEGO.', 'Посвяти время сборке LEGO.'),
    ),
    staticActivity(
      'dancing',
      13,
      text('Dancing', 'Танцы'),
      text('Dancing', 'Танцы'),
      'MusicNotes',
      text('Dance for a while.', 'Потанцуй немного.'),
    ),
    staticActivity(
      'dutch',
      14,
      text('Dutch', 'Нидерландский'),
      text('Dutch', 'Нидерландский'),
      'Translate',
      text('Practice Dutch.', 'Попрактикуй нидерландский.'),
    ),
    staticActivity(
      'spanish',
      15,
      text('Spanish', 'Испанский'),
      text('Spanish', 'Испанский'),
      'Translate',
      text('Practice Spanish.', 'Попрактикуй испанский.'),
    ),
    staticActivity(
      'italian',
      16,
      text('Italian', 'Итальянский'),
      text('Italian', 'Итальянский'),
      'Translate',
      text('Practice Italian.', 'Попрактикуй итальянский.'),
    ),
    aiActivity(
      'psychology',
      17,
      text('Psychology', 'Психология'),
      text('Psychology', 'Психология'),
      'Brain',
      'psychology',
    ),
    aiActivity(
      'design',
      18,
      text('Design portfolio', 'Дизайн-портфолио'),
      text('Design', 'Дизайн'),
      'Palette',
      'design',
    ),
    aiActivity(
      'art',
      19,
      text('Art discovery', 'Открытие искусства'),
      text('Art', 'Искусство'),
      'Image',
      'art',
    ),
  ];
  return activities.map(cloneActivity);
}

export function cloneActivity(activity: Activity): Activity {
  return {
    ...activity,
    name: { ...activity.name },
    chip: { ...activity.chip },
    staticText: activity.staticText ? { ...activity.staticText } : null,
    alternatives: activity.alternatives.map((alternative) => ({
      ...alternative,
      text: { ...alternative.text },
    })),
  };
}
