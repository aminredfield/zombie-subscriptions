import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { graveSummary, orderGraves } from './graveOrder.js';
import { toMonster, type HuntState, type Monster } from '../../monsters/Monster.js';
import { doppelganger, ghost, mkCharge, vampire } from '../../test/factories.js';

const m = (id: string, amount: number, found: Parameters<typeof mkCharge>[0]['monsters'] = [], state: HuntState = 'dormant'): Monster =>
  toMonster(mkCharge({ id, amount, monsters: found }), state);

describe('orderGraves', () => {
  it('puts graves with a monster before the sleeping regular subscriptions', () => {
    const order = orderGraves([
      m('plain-big', 9000),
      m('vamp', 999, [vampire()]),
      m('plain-small', 500),
      m('ghost', 499, [ghost()]),
    ]);
    expect(order.hunting.map((x) => x.id)).toEqual(['vamp', 'ghost']);
    expect(order.sleeping.map((x) => x.id)).toEqual(['plain-big', 'plain-small']);
  });

  it('sorts each group by annual cost, highest first, then by id', () => {
    const order = orderGraves([
      m('b', 1000, [ghost()]),
      m('a', 1000, [ghost()]),
      m('c', 4000, [doppelganger(['x'])]),
      m('s2', 100),
      m('s1', 300),
    ]);
    expect(order.hunting.map((x) => x.id)).toEqual(['c', 'a', 'b']);
    expect(order.sleeping.map((x) => x.id)).toEqual(['s1', 's2']);
  });

  it('a regular subscription the user said "no" to is a Zombie and joins the monsters', () => {
    const order = orderGraves([m('plain', 4500, [], 'zombie'), m('vamp', 999, [vampire()])]);
    expect(order.hunting.map((x) => x.id)).toEqual(['plain', 'vamp']);
    expect(order.sleeping).toEqual([]);
  });

  it('tamed and laid-to-rest graves go to their own pens, in store order', () => {
    const order = orderGraves([
      m('t2', 100, [], 'tamed'),
      m('k1', 900, [vampire()], 'killed'),
      m('t1', 900, [ghost()], 'tamed'),
      m('d', 50),
    ]);
    expect(order.tamed.map((x) => x.id)).toEqual(['t2', 't1']);
    expect(order.laidToRest.map((x) => x.id)).toEqual(['k1']);
    expect(order.sleeping.map((x) => x.id)).toEqual(['d']);
  });

  it('property: every grave lands in exactly one group, and monsters always come before sleeping graves', () => {
    const states: HuntState[] = ['dormant', 'tamed', 'zombie', 'killed'];
    fc.assert(
      fc.property(
        fc.array(
          fc.record({ amount: fc.integer({ min: 0, max: 100_000 }), typed: fc.boolean(), state: fc.constantFrom(...states) }),
          { maxLength: 30 },
        ),
        (specs) => {
          const all = specs.map((s, i) => m(`g${i}`, s.amount, s.typed ? [ghost()] : [], s.state));
          const o = orderGraves(all);
          const ids = [...o.hunting, ...o.sleeping, ...o.tamed, ...o.laidToRest].map((x) => x.id).sort();
          expect(ids).toEqual(all.map((x) => x.id).sort());
          expect(o.hunting.every((x) => x.types.length > 0)).toBe(true);
          expect(o.sleeping.every((x) => x.types.length === 0 && x.state === 'dormant')).toBe(true);
          for (const list of [o.hunting, o.sleeping]) {
            for (let i = 1; i < list.length; i++) {
              expect((list[i - 1]?.charge.annualCost ?? 0) >= (list[i]?.charge.annualCost ?? 0)).toBe(true);
            }
          }
        },
      ),
    );
  });
});

describe('graveSummary', () => {
  it('"7 graves · $X a year at stake" counts every grave and what the haunting ones cost', () => {
    const all = [m('a', 1000, [vampire()]), m('b', 500), m('c', 2000, [], 'tamed'), m('d', 300, [], 'killed')];
    expect(graveSummary(all)).toBe('4 graves · $180.00 a year at stake');
  });

  it('one grave, and nothing left at stake', () => {
    expect(graveSummary([m('a', 1000, [], 'killed')])).toBe('1 grave · nothing left at stake');
  });

  it('never adds currencies together', () => {
    const eur = toMonster(mkCharge({ id: 'e', amount: 1000, currency: 'EUR' }), 'dormant');
    expect(graveSummary([m('a', 1000), eur])).toBe('2 graves · €120.00 + $120.00 a year at stake');
  });
});