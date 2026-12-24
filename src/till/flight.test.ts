import { planTear, TEAR_TIMING, tornEdge, type TearBox } from './flight';

const BOX: TearBox = {
  left: 852,
  top: 24,
  width: 468,
  height: 830,
  viewWidth: 1440,
  viewHeight: 900,
};

/** Сдвиг по вертикали из transform кадра. */
function shiftY(frame: Keyframe): number {
  const match = /translate\([-\d.]+px, ([-\d.]+)px\)/.exec(String(frame.transform));
  return Number(match?.[1]);
}

describe('отрыв чека', () => {
  it('длительности из tokens.json', () => {
    for (const value of Object.values(TEAR_TIMING)) expect(value).toBeGreaterThan(0);
  });

  it('все пять шагов не дольше 1,6 с, новый чек выходит сразу после разрыва', () => {
    for (let n = 0; n < 50; n++) {
      const plan = planTear(BOX);
      expect(plan.total).toBeLessThanOrEqual(1600);
      expect(plan.refeedAt).toBe(TEAR_TIMING.pull + TEAR_TIMING.rip);
      for (const scrap of plan.scraps) {
        expect(scrap.delay + scrap.duration).toBeLessThanOrEqual(plan.total);
      }
    }
  });

  it('кадры по порядку, чек уходит за нижний край окна', () => {
    for (const box of [
      BOX,
      { ...BOX, left: 12, top: 300, width: 366, height: 300, viewWidth: 390, viewHeight: 844 },
    ]) {
      const plan = planTear(box);
      const offsets = plan.fly.map((frame) => Number(frame.offset));
      expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
      expect(offsets.at(-1)).toBe(1);
      expect(box.top + shiftY(plan.fly.at(-1)!)).toBeGreaterThan(box.viewHeight);
    }
  });

  it('каждый раз по-разному', () => {
    const a = planTear(BOX);
    const b = planTear(BOX);
    expect(a.fly).not.toEqual(b.fly);
  });

  it('натяжение: чек и щель сначала дёргает вверх', () => {
    const plan = planTear(BOX, () => 0.5, -1);
    expect(shiftY(plan.fly[1]!)).toBeLessThan(0);
    expect(String(plan.slot[1]!.transform)).toMatch(/translateY\(-/);
  });

  it('нижний край — зубцы целым числом', () => {
    const edge = tornEdge(130, 50, 13, 9);
    expect(edge.startsWith('polygon(0px 0px, 130px 0px, 130px 50px, 123.5px 41px')).toBe(true);
    expect(edge.endsWith('6.5px 41px, 0px 50px)')).toBe(true);
  });
});
