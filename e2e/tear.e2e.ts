import { chunkKinds, expect, key, open, tape, tearKey, test } from './support/fixtures';
import { expectPaperClean, feed, frame, settled, torn, watchPaper } from './support/paper';

/** Отрыв целиком, от нажатия до нового чека у щели (tz-print §4). */
const TEAR_MS = 1600;

test.describe('tz-print §8 п.8: отрыв чека', () => {
  test('летящий чек, клавиши под ним работают, нажатое печатается после исходного', async ({
    page,
  }) => {
    await watchPaper(page);
    await open(page);
    await key(page, 'about').click();
    await key(page, 'skills').click();
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'about', 'skills']);
    await settled(page);
    const line = (await frame(page)).slot;

    const started = Date.now();
    await tearKey(page).click();
    await expect(torn(page).first(), 'нет летящего чека').toBeVisible({ timeout: 500 });
    await expect(feed(page)).toHaveAttribute('data-tearing', /.*/);

    // оторванный чек не перехватывает нажатия
    const passes = await torn(page)
      .first()
      .evaluate((el) => {
        const r = el.getBoundingClientRect();
        const x = Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1);
        const y = Math.min(Math.max(r.top + r.height / 2, 1), window.innerHeight - 1);
        const hit = document.elementFromPoint(x, y);
        return getComputedStyle(el).pointerEvents === 'none' && !(hit && el.contains(hit));
      });
    expect(passes, 'летящий чек перехватывает нажатия').toBe(true);
    await key(page, 'contact').click();
    expect(await torn(page).count(), 'нажатие пришлось не на время отрыва').toBeGreaterThan(0);

    await expect(feed(page)).not.toHaveAttribute('data-tearing', /.*/, {
      timeout: TEAR_MS + 400,
    });
    expect(Date.now() - started, 'отрыв дольше 1,6 с').toBeLessThan(TEAR_MS + 400);
    await settled(page);
    await expect(torn(page)).toHaveCount(0);
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'contact']);

    // зубчатый край над исходным чеком
    const teeth = tape(page).locator('.teeth, [data-teeth]').first();
    await expect(teeth).toBeVisible();
    const edge = await teeth.boundingBox();
    const receipt = await tape(page).locator('[data-chunk="receipt"]').boundingBox();
    expect(edge!.y).toBeLessThanOrEqual(receipt!.y);
    expect((await frame(page)).slot).toBeCloseTo(line, 0);
    await expectPaperClean(page);
  });

  test('от нажатия «Оторвать чек» до конца подачи нового чека не больше 1,6 с', async ({
    page,
  }) => {
    await open(page);
    await key(page, 'about').click();
    await key(page, 'skills').click();
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'about', 'skills']);
    await settled(page);

    // В странице: момент клика и последний кадр, где что-то ещё двигалось —
    // флаги подачи/отрыва, летящий чек или клочки, сдвиг исходного чека.
    await page.evaluate(() => {
      const w = window as unknown as { tearProbe: { t0: number; last: number } };
      w.tearProbe = { t0: 0, last: 0 };
      let prev = '';
      const tick = (now: number) => {
        const p = w.tearProbe;
        if (p.t0) {
          const feed = document.querySelector('[data-feed]');
          const r = document
            .querySelector('[data-feed] [data-chunk="receipt"]')
            ?.getBoundingClientRect();
          const pos = r ? `${r.top.toFixed(1)}:${r.bottom.toFixed(1)}` : '';
          const busy =
            !!feed?.hasAttribute('data-feeding') ||
            !!feed?.hasAttribute('data-tearing') ||
            !!document.querySelector('[data-torn], [data-scrap]') ||
            pos !== prev;
          prev = pos;
          if (busy) p.last = now;
          if (now - p.t0 > 4000) return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      document.addEventListener(
        'click',
        (e) => {
          w.tearProbe.t0 = e.timeStamp;
        },
        { capture: true, once: true },
      );
    });

    await tearKey(page).click();
    await settled(page);
    await page.waitForTimeout(300);
    const { t0, last } = await page.evaluate(
      () => (window as unknown as { tearProbe: { t0: number; last: number } }).tearProbe,
    );
    expect(t0, 'клик по «Оторвать чек» не пойман').toBeGreaterThan(0);
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt']);
    expect(Math.round(last - t0), 'отрыв и подача нового чека дольше 1,6 с').toBeLessThanOrEqual(
      TEAR_MS,
    );
  });

  test('три отрыва подряд и повторные нажатия «Оторвать чек» ничего не ломают', async ({
    page,
  }) => {
    await open(page);
    await settled(page);
    const line = (await frame(page)).slot;
    for (let i = 0; i < 3; i += 1) {
      await key(page, 'skills').click();
      await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'skills']);
      await tearKey(page).click();
      await expect(torn(page).first()).toBeVisible({ timeout: 500 });
      // клавиша может исчезнуть на время отрыва — тогда второго нажатия просто нет
      if (await tearKey(page).isVisible()) await tearKey(page).click({ force: true });
      await settled(page);
      await expect(torn(page)).toHaveCount(0);
      await expect.poll(() => chunkKinds(page)).toEqual(['receipt']);
      expect((await frame(page)).slot).toBeCloseTo(line, 0);
    }
    await key(page, 'about').click();
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'about']);
  });

  test('отрыв сбрасывает невышедший остаток и счётчик «Опыта»', async ({ page, api }) => {
    api.long = true;
    await open(page);
    await key(page, 'experience').click();
    await expect(tape(page).locator('[data-chunk="experience"]')).toHaveCount(1);
    await settled(page);
    await tearKey(page).click();
    await settled(page);
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt']);
    await expect(key(page, 'experience')).toHaveAccessibleName(/0\/4/);
    await page.waitForTimeout(500);
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt']);
  });

  test('отрыв отменяет идущую сборку PDF', async ({ page, api }) => {
    api.mode = 'build';
    await open(page);
    await key(page, 'skills').click();
    await key(page, 'pdf').click();
    await expect(key(page, 'pdf')).toHaveAttribute('aria-busy', 'true', { timeout: 1500 });
    await tearKey(page).click();
    await settled(page);
    await expect(key(page, 'pdf')).not.toHaveAttribute('aria-busy', 'true');
    api.finish();
    await page.waitForTimeout(1000);
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt']);
  });
});

test.describe('tz-print §8 п.9: отрыв без анимаций', () => {
  test.use({ reducedMotion: 'reduce' });

  test('сразу новый чек, без полёта', async ({ page }) => {
    await open(page);
    await key(page, 'about').click();
    await expect.poll(() => chunkKinds(page)).toEqual(['receipt', 'about']);
    await tearKey(page).click();
    await settled(page, 300);
    await expect(torn(page)).toHaveCount(0);
    await expect.poll(() => chunkKinds(page), { timeout: 300 }).toEqual(['receipt']);
  });
});
