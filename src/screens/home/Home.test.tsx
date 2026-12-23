import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { LANG_STORAGE_KEY } from '../../shell/i18n';
import { publishedFixture } from '../../test/content';

describe('Home', () => {
  beforeEach(() => {
    window.localStorage.setItem(LANG_STORAGE_KEY, 'ru');
    window.history.replaceState(null, '', '/');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(publishedFixture('ru')), { status: 200 })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('lists places on the receipt by their short names', async () => {
    const { container } = render(<App />);

    await waitFor(() =>
      expect(container.querySelectorAll('.tape .line').length).toBeGreaterThan(0),
    );
    for (const line of container.querySelectorAll('.tape .line')) {
      expect(line.textContent).toContain('Пример');
      expect(line.textContent).not.toContain('ООО «Пример»');
    }
  });
});
