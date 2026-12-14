export type Dictionary = {
  findSomething: string;
  hintTap: string;
  hintShake: string;
  done: string;
  anotherIdea: string;
  anotherActivity: string;
  aiChip: string;
  offlineChip: string;
  standIn: string;
  standInA11y: string;
  characterA11y: string;
  openPodcast: string;
  activities: string;
  calendar: string;
  settings: string;
  back: string;
  add: string;
  save: string;
  delete: string;
  restore: string;
  restoreTitle: string;
  restoreBody: string;
  deleteActivityTitle: string;
  deleteActivityBody: string;
  deleteCompletionTitle: string;
  deleteCompletionBody: string;
  emptyDay: string;
  moments: (count: number) => string;
  doneCount: (count: number) => string;
  months: readonly string[];
  monthsGenitive: readonly string[];
  weekdays: readonly string[];
  weekdayShort: readonly string[];
  nameEn: string;
  nameRu: string;
  chipEn: string;
  chipRu: string;
  typeLabel: string;
  typeStatic: string;
  typeRandom: string;
  typeAi: string;
  staticEn: string;
  staticRu: string;
  alternatives: string;
  addAlternative: string;
  instructions: string;
  instructionsHelp: string;
  builtInAiHelp: string;
  enabled: string;
  icon: string;
  editorNew: string;
  editorEdit: string;
  issueName: string;
  issueStatic: string;
  issueAlternatives: string;
  issueInstructions: string;
  language: string;
  english: string;
  russian: string;
  sound: string;
  soundHelp: string;
  haptics: string;
  shake: string;
  shakeHelp: string;
  reduceMotion: string;
  reduceMotionHelp: string;
  gemini: string;
  geminiHelp: string;
  mistral: string;
  mistralHelp: string;
  saveKey: string;
  testKey: string;
  clearKey: string;
  testEmpty: string;
  testOk: string;
  testLimited: string;
  testInvalid: string;
  testPayment: string;
  testNetwork: string;
  testMissing: string;
  exportData: string;
  importData: string;
  importTitle: string;
  importBody: string;
  importFailed: string;
  backupShared: string;
  about: string;
  allDisabledBody: string;
  editActivities: string;
  dbError: string;
};

const en: Dictionary = {
  findSomething: 'Find me something',
  hintTap: 'or tap me',
  hintShake: 'or tap me · or give your phone a shake',
  done: 'Done',
  anotherIdea: 'Another idea',
  anotherActivity: 'Another activity',
  aiChip: 'AI idea',
  offlineChip: 'Offline idea',
  standIn: 'STAND-IN · NOT THE FINAL 3D KUSJA',
  standInA11y: 'Stand-in character, not the final Kusja',
  characterA11y: 'Kusja',
  openPodcast: 'Open in Apple Podcasts',
  activities: 'Activities',
  calendar: 'Calendar',
  settings: 'Settings',
  back: 'Back',
  add: 'Add',
  save: 'Save',
  delete: 'Delete',
  restore: 'Restore defaults',
  restoreTitle: 'Restore the original activities?',
  restoreBody: 'This puts the original 19 back, including their text, and switches them on. Activities you added stay. History stays.',
  deleteActivityTitle: 'Delete this activity?',
  deleteActivityBody: 'It leaves your history. You can restore the original 19 later.',
  deleteCompletionTitle: 'Delete this record?',
  deleteCompletionBody: 'The calendar will no longer show it.',
  emptyDay: 'Nothing saved this day.',
  moments: (count) => `${count} real-life moment${count === 1 ? '' : 's'} this month`,
  doneCount: (count) => `${count} done`,
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  monthsGenitive: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  weekdayShort: ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'],
  nameEn: 'Name in English',
  nameRu: 'Name in Russian',
  chipEn: 'Short label in English',
  chipRu: 'Short label in Russian',
  typeLabel: 'Type',
  typeStatic: 'One fixed line',
  typeRandom: 'A list of lines',
  typeAi: 'AI, with an offline list',
  staticEn: 'Line in English',
  staticRu: 'Line in Russian',
  alternatives: 'Lines Kusja can pick',
  addAlternative: 'Add a line',
  instructions: 'Instructions for Kusja',
  instructionsHelp: 'What should a good idea include? Kusja will not drop the safety rules to follow this.',
  builtInAiHelp: 'This activity has its own prompt. A note here is added as a preference.',
  enabled: 'Enabled',
  icon: 'Icon',
  editorNew: 'New activity',
  editorEdit: 'Edit activity',
  issueName: 'Add a name.',
  issueStatic: 'Add the line Kusja should show.',
  issueAlternatives: 'Add at least one line.',
  issueInstructions: 'Tell Kusja what this activity is for.',
  language: 'Language',
  english: 'English',
  russian: 'Русский',
  sound: 'Sound',
  soundHelp: 'Short sounds for a tap, an idea, and finishing. Off until you turn this on. The silent switch still mutes them.',
  haptics: 'Haptics',
  shake: 'Shake to generate',
  shakeHelp: 'Off unless you turn it on. A firm shake, then a short pause.',
  reduceMotion: 'Reduce motion',
  reduceMotionHelp: 'Also follows the iOS Reduce Motion setting. Kusja will not override that.',
  gemini: 'Gemini key',
  geminiHelp: 'Free-tier model gemini-3.5-flash-lite. Google may use free-tier prompts to improve its products. The test only checks the key.',
  mistral: 'Mistral key',
  mistralHelp: 'Mistral needs a paid plan. The free plan cannot call the API. Kusja calls Mistral only if you save a key and turn on the fallback below.',
  saveKey: 'Save key',
  testKey: 'Test key',
  clearKey: 'Remove key',
  testEmpty: 'Enter a key first.',
  testOk: 'Key accepted.',
  testLimited: 'Key accepted. The provider is rate-limiting right now.',
  testInvalid: 'The provider rejected this key.',
  testPayment: 'Mistral needs a paid plan. The free plan cannot call the API.',
  testNetwork: 'Could not reach the provider.',
  testMissing: 'The configured model was not found. The id lives in src/ai/providers.ts.',
  exportData: 'Export a backup',
  importData: 'Import a backup',
  importTitle: 'Replace data on this phone?',
  importBody: 'Activities, history, and settings in the file will replace what is here. API keys stay. This cannot be undone from inside the app.',
  importFailed: 'That file is not a kusja backup this version can read.',
  backupShared: 'Backup ready to share.',
  about: 'kusja keeps everything on this phone except idea requests you send with a key you saved.',
  allDisabledBody: 'I have nothing to choose. That’s okay.',
  editActivities: 'Edit activities',
  dbError: 'Kusja could not open her notebook.',
};

const ru: Dictionary = {
  findSomething: 'Найди мне что-нибудь',
  hintTap: 'или нажми на меня',
  hintShake: 'или нажми на меня · или встряхни телефон',
  done: 'Готово',
  anotherIdea: 'Другая идея',
  anotherActivity: 'Другое занятие',
  aiChip: 'Идея ИИ',
  offlineChip: 'Офлайн-идея',
  standIn: 'МАКЕТ · ЭТО ЕЩЁ НЕ 3D-КУСЯ',
  standInA11y: 'Макет персонажа, это ещё не Куся',
  characterA11y: 'Куся',
  openPodcast: 'Открыть в Apple Podcasts',
  activities: 'Занятия',
  calendar: 'Календарь',
  settings: 'Настройки',
  back: 'Назад',
  add: 'Добавить',
  save: 'Сохранить',
  delete: 'Удалить',
  restore: 'Вернуть исходные',
  restoreTitle: 'Вернуть исходные занятия?',
  restoreBody: '19 исходных занятий вернутся вместе с текстом и снова включатся. Твои добавленные занятия и история останутся.',
  deleteActivityTitle: 'Удалить это занятие?',
  deleteActivityBody: 'История останется. Исходные 19 можно вернуть позже.',
  deleteCompletionTitle: 'Удалить эту запись?',
  deleteCompletionBody: 'Календарь больше её не покажет.',
  emptyDay: 'В этот день пока пусто.',
  moments: (count) => {
    const mod10 = count % 10;
    const mod100 = count % 100;
    let word = 'живых моментов';
    if (mod10 === 1 && mod100 !== 11) word = 'живой момент';
    else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) word = 'живых момента';
    return `${count} ${word} в этом месяце`;
  },
  doneCount: (count) => `${count} сделано`,
  months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  monthsGenitive: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  weekdays: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
  weekdayShort: ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'],
  nameEn: 'Название по-английски',
  nameRu: 'Название по-русски',
  chipEn: 'Короткая подпись по-английски',
  chipRu: 'Короткая подпись по-русски',
  typeLabel: 'Тип',
  typeStatic: 'Одна готовая фраза',
  typeRandom: 'Список фраз',
  typeAi: 'ИИ и запасной список',
  staticEn: 'Фраза по-английски',
  staticRu: 'Фраза по-русски',
  alternatives: 'Фразы, из которых Куся выбирает',
  addAlternative: 'Добавить фразу',
  instructions: 'Инструкция для Куси',
  instructionsHelp: 'Что должно быть в хорошей идее? Правила безопасности Куся не отменит.',
  builtInAiHelp: 'У этого занятия свой запрос. Заметка здесь добавится как пожелание.',
  enabled: 'Включено',
  icon: 'Значок',
  editorNew: 'Новое занятие',
  editorEdit: 'Занятие',
  issueName: 'Добавь название.',
  issueStatic: 'Добавь фразу, которую Куся покажет.',
  issueAlternatives: 'Добавь хотя бы одну фразу.',
  issueInstructions: 'Напиши, для чего это занятие.',
  language: 'Язык',
  english: 'English',
  russian: 'Русский',
  sound: 'Звук',
  soundHelp: 'Короткие звуки на нажатие, идею и завершение. Выключено, пока ты сам не включишь. Бесшумный режим iPhone их всё равно глушит.',
  haptics: 'Вибрация',
  shake: 'Встряхнуть, чтобы выбрать',
  shakeHelp: 'Выключено, пока ты сам не включишь. Нужно заметное встряхивание, потом короткая пауза.',
  reduceMotion: 'Меньше движения',
  reduceMotionHelp: 'Ещё Куся слушает настройку iPhone «Уменьшение движения» и не отменяет её.',
  gemini: 'Ключ Gemini',
  geminiHelp: 'Бесплатная модель gemini-3.5-flash-lite. Google может использовать запросы бесплатного тарифа, чтобы улучшать свои продукты. Проверка только смотрит ключ.',
  mistral: 'Ключ Mistral',
  mistralHelp: 'Mistral нужен платный план. Бесплатный план не вызывает API. Куся позовёт Mistral, только если сохранить ключ и включить запасной вариант ниже.',
  saveKey: 'Сохранить ключ',
  testKey: 'Проверить ключ',
  clearKey: 'Удалить ключ',
  testEmpty: 'Сначала введи ключ.',
  testOk: 'Ключ принят.',
  testLimited: 'Ключ принят. Поставщик сейчас ограничивает частоту.',
  testInvalid: 'Поставщик отклонил этот ключ.',
  testPayment: 'Mistral нужен платный план. Бесплатный план не вызывает API.',
  testNetwork: 'Не удалось связаться с поставщиком.',
  testMissing: 'Настроенная модель не найдена. Её id лежит в src/ai/providers.ts.',
  exportData: 'Сохранить копию',
  importData: 'Восстановить из файла',
  importTitle: 'Заменить данные на этом телефоне?',
  importBody: 'Занятия, история и настройки из файла заменят то, что здесь. Ключи API останутся. Из приложения это не отменить.',
  importFailed: 'Этот файл не похож на копию kusja, которую эта версия умеет читать.',
  backupShared: 'Копия готова к отправке.',
  about: 'kusja хранит всё на этом телефоне, кроме запросов идей, которые ты отправляешь сохранённым ключом.',
  allDisabledBody: 'Мне не из чего выбирать. Это ничего.',
  editActivities: 'К занятиям',
  dbError: 'Куся не смогла открыть свою тетрадь.',
};

export function dictionaryFor(language: 'en' | 'ru'): Dictionary {
  return language === 'ru' ? ru : en;
}

export function formatDayTitle(year: number, monthIndex: number, day: number, t: Dictionary): string {
  const date = new Date(year, monthIndex, day);
  const weekday = t.weekdays[(date.getDay() + 6) % 7] ?? t.weekdays[0];
  const month = t.monthsGenitive[monthIndex] ?? '';
  return `${weekday}, ${day} ${month}`;
}
