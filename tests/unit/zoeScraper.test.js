import { jest } from '@jest/globals';

process.env.TELEGRAM_CHANNEL_URL ||= 'https://t.me/s/test';
const { parseZoeHTML } = await import('../../src/scraper/zoeScraper.js');

const FULL = (first) => `1.1: ${first} 1.2: 18:30 – 23:30 2.1: 18:00 – 23:00`;
const block = (note, body) => `<p><strong>ОНОВЛЕНО ГПВ НА 24 ГРУДНЯ</strong> ${note}</p><p>${body}</p>`;
const page = (...blocks) => `<article>${blocks.join('')}</article>`;

describe('parseZoeHTML', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-24T10:00:00Z') }); // 12:00 за Києвом
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reads "(оновлено HH:MM)" with or without "о" and dates evening updates to the previous day', () => {
    const result = parseZoeHTML(page(
      block('(оновлено 08:52)', FULL('11:00 – 16:00')),
      block('(оновлено о 03:38)', FULL('10:00 – 15:00')),
      block('(оновлено 23:36)', FULL('09:00 – 14:00'))
    ));

    expect(result.map((s) => s.messageDate)).toEqual([
      '2026-12-24T06:52:00.000Z',
      '2026-12-24T01:38:00.000Z',
      '2026-12-23T21:36:00.000Z'
    ]);
  });

  it('skips a block for one river bank only', () => {
    const result = parseZoeHTML(page(
      block('(для мешканців правобережної частини)(оновлено 10:10)', FULL('10:00 – 15:00')),
      block('(оновлено 08:52)', FULL('11:00 – 16:00'))
    ));

    expect(result).toHaveLength(1);
    expect(result[0].parsed.queues[0].intervals).toEqual([{ start: '11:00', end: '16:00' }]);
  });

  it('skips a newer update that lists only some of the queues', () => {
    const result = parseZoeHTML(page(
      block('(оновлено 11:00)', '2.1: 17:00 – 19:00'),
      block('(оновлено 08:52)', FULL('11:00 – 16:00'))
    ));

    expect(result).toHaveLength(1);
    expect(result[0].parsed.queues).toHaveLength(3);
  });
});
