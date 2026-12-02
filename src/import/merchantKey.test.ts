import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { cardIds, cardPaymentLabel, directionPhrase, isPaymentPhrase, merchantKey, stripVolatile } from './merchantKey.js';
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
