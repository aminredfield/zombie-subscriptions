import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { cardIds, cardPaymentLabel, directionPhrase, isNoiseWord, isPaymentPhrase, merchantKey, stripVolatile } from './merchantKey.js';
import { normaliseDescriptor } from '../parser/normaliseDescriptor.js';
import { isGhostGroup } from '../detection/detectGhost.js';

const idOnly = (rrn: string, file: string, time: string): string =>
  `Оплата\u200B по карте 8600 **** **** 4417 по MID 000000010001882 в TID 10005551 RRN ${rrn} файл ${file} время ${time} статус: проведено канал: терминал`;

describe('stripVolatile', () => {
  it('removes zero-width characters, RRN, file names, timestamps, masked cards and long ids', () => {
    const out = stripVolatile(`Оплата\u200B по карте 4400 **** **** 1234 RRN 412345678901 UBCL_20260105_001.xml 2026-01-05 14:32:10 ref 9876543210`);
    expect(out).toBe('Оплата по карте ref');
  });

  it('removes dotted dates, clock times and masks without spaces', () => {
    expect(stripVolatile('PAYMENT 05.01.2026 14:32 card 440012******1234 ok')).toBe('PAYMENT card ok');
    expect(stripVolatile('TOP UP ****1234')).toBe('TOP UP');
  });

  it('keeps short numbers that can be part of a name', () => {
    expect(stripVolatile('STORE 24 OPEN')).toBe('STORE 24 OPEN');
  });
});

describe('cardIds', () => {
  it('reads the merchant and terminal ids', () => {
    expect(cardIds('по MID 000000010001882 в TID 10005551')).toEqual({ mid: '000000010001882', tid: '10005551' });
    expect(cardIds('Оплата в кафе')).toEqual({});
  });
});

describe('merchantKey', () => {
  it('the same merchant with a different RRN, file and time gets the same key', () => {
    const a = merchantKey(idOnly('410000000001', 'UBCL_20260105_001.xml', '2026-01-05 09:10:11'));
    const b = merchantKey(idOnly('419999999999', 'UBCL_20260605_003.xml', '2026-06-05 23:59:00'));
    expect(a).toBe(b);
    expect(a).toBe('MID000000010001882');
  });

  it('property: any RRN, file number and time give the same key', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100000000000, max: 999999999999 }),
        fc.integer({ min: 0, max: 999 }),
        fc.integer({ min: 0, max: 23 }),
        fc.integer({ min: 0, max: 59 }),
        (rrn, file, hh, mm) => {
          const time = `2026-02-05 ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`;
          const key = merchantKey(idOnly(String(rrn), `UBCL_20260205_${String(file).padStart(3, '0')}.xml`, time));
          expect(key).toBe('MID000000010001882');
        },
      ),
    );
  });

  describe('the real card-payment shape: network word and currency code before the ids', () => {
    // The shape of a real export, with synthetic numbers (no real brand in the file name).
    const real = (mid: string, tid: string, rrn: string, file: string, when: string): string =>
      `Оплата по карте МПС UZS 491699******4026 по MID ${mid} в TID ${tid} сог-но RRN ${rrn} в UBCL_us-on-us_card_${file}_1001_14_2_001.xml, ${when}`;

    it('"МПС UZS" is noise: the key falls back to the merchant id', () => {
      const key = merchantKey(real('000000010001882', '10005551', '2512060328543258', '20251207', '2025-12-06 15.17.28'));
      expect(key).toBe('MID000000010001882');
      expect(cardPaymentLabel(key)).toBe('Card payment · merchant …1882');
    });

    it('three different merchant ids give three different keys', () => {
      const keys = ['000000010001882', '000000010004417', '000000020007310'].map((mid, i) =>
        merchantKey(real(mid, `1000555${i}`, `251206032854325${i}`, '20251207', '2025-12-06 15.17.28')),
      );
      expect(new Set(keys).size).toBe(3);
    });

    it('the same merchant id with a different RRN, file and time gives one key', () => {
      const keys = [
        real('000000010001882', '10005551', '2512060328543258', '20251207', '2025-12-06 15.17.28'),
        real('000000010001882', '10005551', '2601120911002244', '20260113', '2026-01-12 09.11.00'),
        real('000000010001882', '10005551', '2602280000000001', '20260301', '2026-02-28 23.59.59'),
      ].map(merchantKey);
      expect(new Set(keys)).toEqual(new Set(['MID000000010001882']));
    });

    it('network words, currency codes, prepositions and "сог-но" are noise; real names are not', () => {
      for (const w of ['МПС', 'MPS', 'UZS', 'usd', 'RUB', 'EUR', 'KZT', 'по', 'в', 'на', 'с', 'сог-но']) expect(isNoiseWord(w), w).toBe(true);
      for (const w of ['GRIMBYTE', 'Cloud', 'Лавка']) expect(isNoiseWord(w), w).toBe(false);
    });

    it('a named merchant in the same shape keeps its name', () => {
      expect(merchantKey('Оплата по карте МПС UZS GRIMBYTE CLOUD 491699******4026 по MID 000000020007310 в TID 1')).toBe('GRIMBYTE CLOUD');
    });
  });

  it('unknown leading words are part of the name (found by the CSV-vs-XLSX property test)', () => {
    expect(merchantKey('BONE BROTH BOX')).toBe('BONE BROTH BOX');
    expect(merchantKey('Lantern Club monthly')).toBe('Lantern Club monthly');
  });

  it('a payment that names its merchant is keyed by the name, not the id', () => {
    expect(merchantKey('Оплата по карте GRIMBYTE CLOUD по MID 000000020007310 в TID 10007788 RRN 410000395950 статус: проведено')).toBe(
      'GRIMBYTE CLOUD',
    );
  });

  it('a refund keeps "Refund" in front so it attaches to the charge', () => {
    expect(merchantKey('Возврат оплаты по карте GRIMBYTE CLOUD RRN 410007911081')).toBe('Refund GRIMBYTE CLOUD');
  });

  it('with only a terminal id, the terminal id is the key', () => {
    expect(merchantKey('Оплата по карте в TID 10005551')).toBe('TID10005551');
  });

  it('the id key normalises without losing its digits and reads as a Ghost', () => {
    const key = merchantKey(idOnly('410000000001', 'a.xml', '2026-01-05 09:10'));
    const normalised = normaliseDescriptor(key);
    expect(normalised).toBe('Mid000000010001882');
    expect(isGhostGroup([key], normalised)).toBe(true);
  });
});

describe('cardPaymentLabel', () => {
  it('shows the last four digits of the merchant id', () => {
    expect(cardPaymentLabel('MID000000010001882')).toBe('Card payment · merchant …1882');
    expect(cardPaymentLabel('Refund MID000000010001882')).toBe('Card payment · merchant …1882');
    expect(cardPaymentLabel('TID10005551')).toBe('Card payment · terminal …5551');
    expect(cardPaymentLabel('Grimbyte Cloud')).toBeNull();
  });
});

describe('directionPhrase', () => {
  it.each([
    ['Оплата\u200B по карте 8600 **** 4417 по MID 1', 'Оплата по карте'],
    ['Поступление заработной платы от ООО', 'Поступление'],
    ['Возврат оплаты по карте GRIMBYTE', 'Возврат оплаты'],
    ['Зачисление перевода с карты', 'Зачисление'],
    ['Card payment GHOUL GYM', 'Card payment'],
    ['Lantern Club monthly 12', 'Lantern Club'],
    ['12345678', 'Other'],
  ])('%s → %s', (text, phrase) => {
    expect(directionPhrase(text)).toBe(phrase);
  });

  it('payment words are payments, refunds never are', () => {
    expect(isPaymentPhrase('Оплата по карте')).toBe(true);
    expect(isPaymentPhrase('Списание')).toBe(true);
    expect(isPaymentPhrase('Card payment')).toBe(true);
    expect(isPaymentPhrase('Возврат оплаты')).toBe(false);
    expect(isPaymentPhrase('Поступление')).toBe(false);
    expect(isPaymentPhrase('Зачисление')).toBe(false);
  });
});
