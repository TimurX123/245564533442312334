import type { Course } from '../types';

export const equations: Course = {
  id: 'equations',
  title: 'Уравнения',
  tagline: 'Весы, коробки и таинственный x',
  description: 'Уравнение — это весы в равновесии. Научимся находить x так, чтобы весы не перекосились.',
  accent: 'violet',
  icon: '⚖️',
  level: '6–7 класс',
  lessons: [
    {
      id: 'balance',
      title: 'Весы равновесия',
      summary: 'Главное правило уравнений — на настоящих весах.',
      icon: '⚖️',
      steps: [
        {
          kicker: 'Загадка',
          blocks: [
            {
              type: 'text',
              text: 'Слева на весах — закрытая коробка *x* и 3 гирьки по 1 кг. Справа — 7 гирек. Весы в равновесии. Сколько весит коробка?',
            },
            { type: 'widget', widget: { kind: 'balance', x: 4, left: { x: 1, units: 3 }, right: { x: 0, units: 7 }, goal: 'isolate' } },
          ],
          prompt: 'Снимай гирьки так, чтобы на одной чаше осталась только коробка, а весы — в равновесии.',
          question: { type: 'widget' },
          hint: 'Если снять гирьку только с одной чаши, весы перекосятся. Снимай парами — с обеих сторон.',
          solution: 'Снимаем по 3 гирьки с каждой чаши: слева остаётся коробка, справа — 4 гирьки. Коробка весит **4 кг**.',
        },
        {
          kicker: 'Идея',
          blocks: [
            { type: 'text', text: 'То, что ты сейчас сделал, — это решение уравнения:' },
            { type: 'math', text: 'x + 3 = 7' },
            {
              type: 'text',
              text: 'Знак «=» — это весы в равновесии. Главное правило: **что делаешь с одной частью — делай и с другой**. Тогда равенство не нарушится.',
            },
            { type: 'math', text: 'x + 3 − 3 = 7 − 3' },
            { type: 'math', text: 'x = 4' },
            { type: 'note', tone: 'warning', text: 'Если убрать гирьку только с одной чаши, весы перекосятся — и равенство станет неверным.' },
          ],
        },
        {
          kicker: 'Попробуй',
          blocks: [
            { type: 'text', text: 'Две одинаковые коробки и 1 гирька уравновешивают 7 гирек.' },
            { type: 'math', text: '2x + 1 = 7' },
            { type: 'widget', widget: { kind: 'balance', x: 3, left: { x: 2, units: 1 }, right: { x: 0, units: 7 }, goal: 'isolate' } },
          ],
          question: { type: 'widget' },
          hint: 'Сначала убери лишнюю гирьку с обеих чаш, а потом раздели обе чаши на 2.',
          solution: '2x + 1 = 7 → 2x = 6 → x = 3. Делить тоже можно — главное, **обе** части сразу.',
        },
        {
          kicker: 'Задача',
          blocks: [
            { type: 'text', text: 'Теперь без весов. Найди *x*:' },
            { type: 'math', text: 'x + 5 = 12' },
          ],
          question: { type: 'number', answer: 7 },
          solution: 'Вычитаем 5 из обеих частей: x = 12 − 5 = **7**. Проверка: 7 + 5 = 12 ✓',
        },
        {
          kicker: 'Задача',
          blocks: [{ type: 'math', text: '3x + 2 = 17' }],
          question: { type: 'number', answer: 5 },
          hint: 'Сначала избавься от «+ 2», потом раздели на 3.',
          solution: '3x + 2 = 17 → 3x = 15 → x = **5**.',
        },
        {
          kicker: 'Подумай',
          blocks: [
            {
              type: 'text',
              text: 'А как быть, если в уравнении **минус**? Тогда гирьки не снимают, а **добавляют**: прибавим 4 к обеим частям.',
            },
            { type: 'math', text: 'x − 4 = 9' },
          ],
          question: { type: 'number', answer: 13 },
          solution: 'x − 4 + 4 = 9 + 4, значит x = **13**. Проверка: 13 − 4 = 9 ✓',
        },
        {
          kicker: 'Задача',
          blocks: [
            {
              type: 'text',
              text: 'Я задумал число, умножил его на 4 и вычел 6. Получилось 26. Какое число я задумал?',
            },
          ],
          question: { type: 'number', answer: 8 },
          hint: 'Составь уравнение: 4x − 6 = 26.',
          solution: '4x − 6 = 26 → 4x = 32 → x = **8**.',
        },
      ],
    },
    {
      id: 'both-sides',
      title: 'x с обеих сторон',
      summary: 'Когда коробки стоят на обеих чашах весов.',
      icon: '🔀',
      steps: [
        {
          kicker: 'Исследуй',
          blocks: [
            { type: 'text', text: 'Теперь коробки стоят на обеих чашах:' },
            { type: 'math', text: '5x + 2 = 3x + 10' },
            { type: 'widget', widget: { kind: 'balance', x: 4, left: { x: 5, units: 2 }, right: { x: 3, units: 10 }, goal: 'isolate' } },
          ],
          question: { type: 'widget' },
          hint: 'Коробки одинаковые — их тоже можно снимать парами. Сними по коробке с обеих чаш три раза.',
          solution: '5x + 2 = 3x + 10 → 2x + 2 = 10 → 2x = 8 → x = **4**.',
        },
        {
          kicker: 'Правило',
          blocks: [
            {
              type: 'text',
              text: 'Математики обычно пишут короче: **переносят** слагаемые через знак «=» и меняют их знак на противоположный.',
            },
            { type: 'math', text: '5x − 3x = 10 − 2' },
            {
              type: 'note',
              text: 'Это не новое правило, а всё те же весы: «перенести 3x влево» — значит вычесть 3x из обеих частей.',
            },
          ],
        },
        {
          kicker: 'Какой шаг верный?',
          blocks: [
            { type: 'text', text: 'Ученик решает уравнение:' },
            { type: 'math', text: '7x − 4 = 3x + 8' },
          ],
          prompt: 'Какой первый шаг правильный?',
          question: {
            type: 'choice',
            options: [
              { text: '7x − 3x = 8 + 4', correct: true },
              { text: '7x + 3x = 8 − 4', why: 'При переносе знак меняется: 3x справа превращается в −3x слева, а −4 слева — в +4 справа.' },
              { text: '7x − 3x = 8 − 4', why: '3x перенесли верно, а вот −4 при переносе вправо должно стать +4.' },
            ],
          },
          solution: '7x − 3x = 8 + 4, то есть 4x = 12.',
        },
        {
          kicker: 'Задача',
          blocks: [{ type: 'math', text: '7x − 4 = 3x + 8' }],
          prompt: 'Доведи до конца: чему равен x?',
          question: { type: 'number', answer: 3 },
          solution: '4x = 12 → x = **3**. Проверка: 7 · 3 − 4 = 17 и 3 · 3 + 8 = 17 ✓',
        },
        {
          kicker: 'Задача',
          blocks: [{ type: 'math', text: '2(x + 3) = 14' }],
          question: { type: 'number', answer: 4 },
          hint: 'Можно сначала разделить обе части на 2.',
          solution: 'Делим на 2: x + 3 = 7 → x = **4**.',
        },
        {
          kicker: 'Задача',
          blocks: [
            {
              type: 'text',
              text: 'У Миши в 3 раза больше марок, чем у Коли. Если Миша отдаст Коле 10 марок, марок у них станет поровну. Сколько марок у Коли?',
            },
          ],
          question: { type: 'number', answer: 10 },
          hint: 'Пусть у Коли x марок, тогда у Миши 3x. После подарка: 3x − 10 = x + 10.',
          solution: '3x − 10 = x + 10 → 2x = 20 → x = **10**. У Коли 10 марок, у Миши 30. После обмена у обоих по 20 ✓',
        },
        {
          kicker: 'С дробью',
          blocks: [{ type: 'math', text: 'x/3 + 2 = 6' }],
          question: { type: 'number', answer: 12 },
          hint: 'Сначала убери «+ 2», потом умножь обе части на 3.',
          solution: 'x/3 = 4 → x = 4 · 3 = **12**.',
        },
      ],
    },
    {
      id: 'negative',
      title: 'Когда x меньше нуля',
      summary: 'Отрицательные числа: термометр, долги и уравнения.',
      icon: '🌡️',
      steps: [
        {
          kicker: 'Разминка',
          blocks: [
            { type: 'text', text: 'Отрицательные числа живут слева от нуля — как температура зимой.' },
            { type: 'widget', widget: { kind: 'numberLine', min: -5, max: 5, parts: 1, start: 2, goal: { value: -3 } } },
          ],
          prompt: 'Утром было +2°, к вечеру похолодало на 5°. Перетащи точку туда, где окажется температура.',
          question: { type: 'widget' },
          solution: 'Шагаем от +2 на 5 делений влево: 2 − 5 = **−3**.',
        },
        {
          kicker: 'Задача',
          blocks: [{ type: 'text', text: 'Ночью было −3°, к обеду потеплело на 8°. Сколько градусов стало?' }],
          question: { type: 'number', answer: 5, unit: '°' },
          solution: '−3 + 8 = **5**°.',
        },
        {
          kicker: 'Задача',
          blocks: [
            { type: 'text', text: 'Найди *x*. Ответ может быть отрицательным — минус тоже можно написать от руки.' },
            { type: 'math', text: 'x + 9 = 4' },
          ],
          question: { type: 'number', answer: -5 },
          solution: 'x = 4 − 9 = **−5**. Проверка: −5 + 9 = 4 ✓',
        },
        {
          kicker: 'Задача',
          blocks: [{ type: 'math', text: '3x + 7 = 1' }],
          question: { type: 'number', answer: -2 },
          hint: '3x = 1 − 7. Сколько это?',
          solution: '3x = −6 → x = **−2**.',
        },
        {
          kicker: 'Задача',
          blocks: [{ type: 'text', text: 'Сумма двух чисел равна 3. Одно из них — 11. Найди другое.' }],
          question: { type: 'number', answer: -8 },
          solution: '11 + x = 3 → x = 3 − 11 = **−8**.',
        },
      ],
    },
  ],
};
