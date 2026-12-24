import { parseScheduleMessage, hasScheduleKeywords, isPartialRegionalSchedule } from '../../src/scraper/parser.js';

describe('parseScheduleMessage', () => {
  it('parses queues with emoji bullet prefix', () => {
    const text = `11 ЛЮТОГО ПО ЗАПОРІЗЬКІЙ ОБЛАСТІ ДІЯТИМУТЬ ГПВ

🔹1.1: 00:00 – 05:00, 09:00 – 14:00, 18:00 – 23:00
🔹1.2: 00:00 – 05:00, 09:00 – 14:00, 18:00 – 23:00
🔹2.1: 00:00 – 00:30, 04:30 – 09:30, 13:30 – 18:30, 22:30 – 24:00`;

    const result = parseScheduleMessage(text);

    expect(result.queues).toHaveLength(3);
    expect(result.queues[0]).toEqual({
      queue: '1.1',
      intervals: [
        { start: '00:00', end: '05:00' },
        { start: '09:00', end: '14:00' },
        { start: '18:00', end: '23:00' }
      ]
    });
    expect(result.queues[2]).toEqual({
      queue: '2.1',
      intervals: [
        { start: '00:00', end: '00:30' },
        { start: '04:30', end: '09:30' },
        { start: '13:30', end: '18:30' },
        { start: '22:30', end: '00:00' }
      ]
    });
  });

  it('still parses old format without emoji', () => {
    const text = `1.1: 00:00 – 02:00\n2.2: 02:00 – 04:00`;

    const result = parseScheduleMessage(text);

    expect(result.queues).toHaveLength(2);
    expect(result.queues.map((q) => q.queue)).toEqual(['1.1', '2.2']);
  });

  it('parses lightning-prefixed format with intervals on separate lines', () => {
    const text = `За терміновою вказівкою НЕК "Укренерго" оновлено графік погодинних відключень на 03 листопада:

⚡ Черга 1.1
 з 09:00 до 13:00
 з 16:00 до 20:00

⚡ Черга 1.2
 з 09:00 до 13:00
 з 16:00 до 20:00

⚡ Черга 3.2
 з 05:30 до 09:30
 з 12:30 до 16:30
 з 19:30 до 22:30

⚡ Черга 6.2
 з 05:30 до 09:30
 з 12:30 до 16:30
 з 19:30 до 22:30`;

    const result = parseScheduleMessage(text, '2026-11-03T10:00:00Z');

    expect(result.date).toBe('2026-11-03');
    expect(result.queues.map((q) => q.queue)).toEqual(['1.1', '1.2', '3.2', '6.2']);
    expect(result.queues[0].intervals).toEqual([
      { start: '09:00', end: '13:00' },
      { start: '16:00', end: '20:00' }
    ]);
    expect(result.queues[2].intervals).toEqual([
      { start: '05:30', end: '09:30' },
      { start: '12:30', end: '16:30' },
      { start: '19:30', end: '22:30' }
    ]);
  });

  it('parses real Telegram text flattened to a single line (no newlines)', () => {
    const text = 'За терміновою вказівкою НЕК "Укренерго" оновлено графік погодинних відключень на 03 листопада:⚡ Черга 1.1 з 09:00 до 13:00 з 16:00 до 20:00⚡ Черга 4.1 з 09:00 до 13:00 з 16:00 до 20:00⚡ Черга 6.2 з 05:30 до 09:30 з 12:30 до 16:30 з 19:30 до 22:30';

    const result = parseScheduleMessage(text, '2026-11-03T05:20:43+00:00');

    expect(result.queues.map((q) => q.queue)).toEqual(['1.1', '4.1', '6.2']);
    expect(result.queues[1].intervals).toEqual([
      { start: '09:00', end: '13:00' },
      { start: '16:00', end: '20:00' }
    ]);
  });
  it('parses "Черга X.Y:" lines with intervals separated by semicolons', () => {
    const text = 'Відповідно до команди НЕК «Укренерго», 06 листопада по Запорізькій області будуть застосовані графіки погодинних відключень (ГПВ).Години відсутності електропостачання по чергам (підчергам) (з урахуванням 30 хвилин на перемикання):Черга 1.1: 12:00 - 17:00; 21:00 - 24:00Черга 1.2: 00:00 - 02:00; 06:00 - 11:00; 15:00 - 20:00Черга 2.2: 00:00 - 05:00;09:00 - 14:00; 18:00 - 22:30Черга 6.2: 04:30 - 09:30;13:30 - 18:30Також з 00:00 до 24:00 діятимуть графіки обмеження потужності (ГОП) в повному обсязі (5 черг).';

    const result = parseScheduleMessage(text, '2026-11-05T17:56:47+00:00');

    expect(result.date).toBe('2026-11-06');
    expect(result.queues.map((q) => q.queue)).toEqual(['1.1', '1.2', '2.2', '6.2']);
    expect(result.queues[0].intervals).toEqual([
      { start: '12:00', end: '17:00' },
      { start: '21:00', end: '00:00' }
    ]);
    expect(result.queues[2].intervals).toEqual([
      { start: '00:00', end: '05:00' },
      { start: '09:00', end: '14:00' },
      { start: '18:00', end: '22:30' }
    ]);
    expect(result.queues[3].intervals).toEqual([
      { start: '04:30', end: '09:30' },
      { start: '13:30', end: '18:30' }
    ]);
  });
});

describe('hasScheduleKeywords', () => {
  it('matches old and new schedule message wording', () => {
    expect(hasScheduleKeywords('ГПВ на завтра')).toBe(true);
    expect(hasScheduleKeywords('Години відсутності електропостачання')).toBe(true);
    expect(hasScheduleKeywords('За терміновою вказівкою оновлено графік погодинних відключень на 03 листопада:')).toBe(true);
  });

  it('ignores unrelated posts', () => {
    expect(hasScheduleKeywords('Час передавати покази електролічильників')).toBe(false);
  });
});

describe('text after the last queue', () => {
  it('keeps the last queue when an unknown sentence follows it', () => {
    const text = 'Оновлено графік на 24 грудня.6.1: 14:30 – 19:306.2: 14:30 – 19:30.‼️Увага!!! Дані зміни';

    const result = parseScheduleMessage(text, '2026-12-24T08:24:51+00:00');

    expect(result.queues.map((q) => q.queue)).toEqual(['6.1', '6.2']);
    expect(result.queues[1].intervals).toEqual([{ start: '14:30', end: '19:30' }]);
  });

  it('keeps the last "⚡ Черга" line followed by a warning', () => {
    const text = 'Графік на 22.12.2026:⚡ Черга 6.2 з 08:30 до 13:30 з 17:30 до 22:30⚠️ Час відключень може змінюватися';

    const result = parseScheduleMessage(text, '2026-12-21T22:30:19+00:00');

    expect(result.queues).toEqual([
      { queue: '6.2', intervals: [{ start: '08:30', end: '13:30' }, { start: '17:30', end: '22:30' }] }
    ]);
  });

  it('does not add the industrial limits sentence to the last queue', () => {
    const text = 'ГПВ на 24 грудня 6.2: 09:30 – 14:30, 23:00 – 24:00Також з 00:00 до 24:00 діятимуть ГОП';

    const result = parseScheduleMessage(text, '2026-12-23T19:32:46+00:00');

    expect(result.queues[0].intervals).toHaveLength(2);
  });
});

describe('isPartialRegionalSchedule', () => {
  it('detects schedules for one river bank only', () => {
    expect(isPartialRegionalSchedule('До уваги мешканців правобережної частини Дніпровського району!')).toBe(true);
    expect(isPartialRegionalSchedule('Дані зміни стосуються тільки мешканців правобережної частини')).toBe(true);
    expect(isPartialRegionalSchedule('ОНОВЛЕНО ГПВ (для мешканців правобережної частини)')).toBe(true);
  });

  it('keeps region-wide schedules and news mentioning the right bank', () => {
    expect(isPartialRegionalSchedule('24 грудня по Запорізькій області будуть застосовані ГПВ')).toBe(false);
    expect(isPartialRegionalSchedule('Складна ситуація з електропостачанням правобережної частини Запоріжжя')).toBe(false);
  });
});
