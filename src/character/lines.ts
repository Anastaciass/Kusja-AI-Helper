import type { Language } from '../domain/types';
import { pickIndex } from '../domain/random';

export type LineState =
  | 'idle'
  | 'thinking'
  | 'ideaFound'
  | 'completed'
  | 'wake'
  | 'drowsy'
  | 'sleeping'
  | 'allDisabled';

const lines: Record<LineState, Record<Language, readonly string[]>> = {
  idle: {
    en: [
      'Bored? Let\u2019s find something real.',
      'The scroll can wait. I can\u2019t.',
      'Hi. Want one small real thing?',
      'I\u2019m here, and a little restless.',
      'Hello. I borrowed you from the feed.',
      'A real minute sounds nicer.',
      'I have ideas. Some are wonderfully ordinary.',
      'Your hands called. Sort of.',
    ],
    ru: [
      'Скучно? Давай найдём что-нибудь настоящее.',
      'Лента подождёт. Я — нет.',
      'Привет. Хочешь одно маленькое настоящее дело?',
      'Я здесь и немного не сижу на месте.',
      'Здравствуй. Я украла тебя у ленты.',
      'Настоящая минута приятнее.',
      'У меня есть идеи. Некоторые чудесно обычные.',
      'Я так рада тебя видеть!',
    ],
  },
  thinking: {
    en: [
      'Let me look for something good.',
      'One moment. I\u2019m choosing.',
      'Digging through the interesting pile.',
      'Something you can actually start.',
      'Don\u2019t scroll. I\u2019m thinking. It\u2019s different.',
    ],
    ru: [
      'Сейчас найду что-нибудь хорошее.',
      'Минуту. Я выбираю.',
      'Роюсь в интересной куче.',
      'Что-нибудь, что можно начать.',
      'Не листай. Я думаю. Это другое.',
    ],
  },
  ideaFound: {
    en: [
      'Ooh — this one\u2019s for you.',
      'Okay. This one.',
      'I like this. It\u2019s specific.',
      'Here. No feed, just a thing.',
      'This feels doable.',
      'Take this one and go.',
      'A small mission, if you want it.',
      'I picked this on purpose.',
    ],
    ru: [
      'О — это для тебя.',
      'Так. Вот это.',
      'Мне нравится. Оно конкретное.',
      'Держи. Не лента, а дело.',
      'Это можно сделать.',
      'Бери и иди.',
      'Маленькая миссия, если захочешь.',
      'Я выбрала это не случайно.',
    ],
  },
  completed: {
    en: [
      'You did it. That\u2019s a real thing.',
      'Nice. The day noticed.',
      'I\u2019ll remember this one.',
      'Done. I\u2019m a little proud of us.',
      'Good. Really good.',
      'That counted.',
    ],
    ru: [
      'Сделано. Это было по-настоящему.',
      'Хорошо. День это заметил.',
      'Я запомню.',
      'Готово. Я немного горжусь нами.',
      'Здорово. Правда здорово.',
      'Это засчитано. Я рада.',
    ],
  },
  wake: {
    en: ['Oh, hello again.', 'I was resting my eyes.', 'Back. What shall we find?', 'You tapped. I\u2019m up.'],
    ru: ['О, снова привет.', 'Я просто прикрыла глаза.', 'Я проснулась.', 'Ты здесь — и я тоже.'],
  },
  drowsy: {
    en: ['Getting sleepy.', 'It\u2019s been quiet. I might nap.'],
    ru: ['Меня клонит в сон.', 'Тихо уже давно. Я, кажется, задремлю.'],
  },
  sleeping: {
    en: ['I\u2019ll be quiet.', 'Resting. Tap if you want me.'],
    ru: ['Я побуду тихой.', 'Отдыхаю. Нажми, если я нужна.'],
  },
  allDisabled: {
    en: ['Everything is switched off.', 'I have nothing to choose. That\u2019s okay.'],
    ru: ['Все занятия выключены.', 'Мне не из чего выбирать. Это ничего.'],
  },
};

export function linePool(state: LineState, language: Language): readonly string[] {
  return lines[state][language];
}

export function pickLine(
  pool: readonly string[],
  previous: string | null,
  rng: () => number = Math.random,
): string {
  const choices = pool.length > 1 && previous ? pool.filter((line) => line !== previous) : pool;
  return choices[pickIndex(choices.length, rng)] ?? pool[0] ?? '';
}
