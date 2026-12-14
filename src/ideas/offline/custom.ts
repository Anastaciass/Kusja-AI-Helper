import { rows } from './types';

/** Used only for custom AI activities, which have no fixed subject list. */
export const customOfflineIdeas = rows('custom', [
  ['The next visible piece', 'Следующий видимый кусок', 'Open the work and do the next piece you can see without asking anyone. Leave a note of where you stopped.', 'Открой работу и сделай следующий кусок, который виден без чужой помощи. Оставь заметку, где остановился.'],
  ['Ten minutes of arranging, then stop', 'Привести в порядок и остановиться', 'Put the tools or files for this activity where your hands expect them. The arranging counts.', 'Положи инструменты или файлы этого занятия туда, где руки их ждут. Само раскладывание считается.'],
  ['One ugly first version', 'Одна некрасивая первая версия', 'Make a version you would not show. The point is that it exists.', 'Сделай версию, которую не стал бы показывать. Смысл в том, что она есть.'],
  ['Teach it to a chair', 'Объясни это стулу', 'Explain the next step out loud as if the chair had to do it. Then do that step.', 'Объясни следующий шаг вслух так, будто его должен сделать стул. Потом сделай этот шаг.'],
  ['Remove one obstacle', 'Убери одно препятствие', 'Find the single thing that makes starting annoying — a missing file, a blunt pencil, a closed window — and fix only that.', 'Найди одну вещь, из-за которой начинать неприятно: нет файла, тупой карандаш, закрытое окно — и поправь только её.'],
  ['Copy a good example once', 'Один раз срисуй хороший пример', 'Find a real example you are allowed to study and copy one part of it by hand or in your own words.', 'Найди настоящий пример, который тебе можно изучать, и перепиши одну его часть рукой или своими словами.'],
  ['Stop at a clear edge', 'Остановись на ясном крае', 'Work until you reach a place with an obvious next step, then write that step down and leave.', 'Работай, пока не дойдёшь до места с очевидным следующим шагом, запиши этот шаг и уйди.'],
  ['Use the worse tool on purpose', 'Нарочно возьми худший инструмент', 'Do a small part with the simpler tool: paper instead of the app, or a walk instead of another tab.', 'Сделай маленькую часть более простым инструментом: бумага вместо приложения или прогулка вместо ещё одной вкладки.'],
]);
