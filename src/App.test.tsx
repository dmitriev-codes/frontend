import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Lang } from './api/types';
import { App } from './App';
import { LANG_STORAGE_KEY } from './shell/i18n';
import { publishedFixture } from './test/content';

function mockContent() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const lang = new URL(String(input), 'http://localhost').searchParams.get('lang') as Lang;
    return new Response(JSON.stringify(publishedFixture(lang)), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('App', () => {
  beforeEach(() => {
    window.localStorage.setItem(LANG_STORAGE_KEY, 'ru');
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('prints the home receipt from the api', async () => {
    const fetchMock = mockContent();
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Тест Тестов' })).toBeInTheDocument();
    expect(screen.getByText('Первая строка')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/content?lang=ru', expect.anything());
  });

  it('switches to english with the language key', async () => {
    const fetchMock = mockContent();
    render(<App />);
    await screen.findByRole('heading', { name: 'Тест Тестов' });

    fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));

    expect(await screen.findByRole('heading', { name: 'Test Person' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith('/api/content?lang=en', expect.anything());
    expect(document.documentElement.lang).toBe('en');
    expect(window.localStorage.getItem(LANG_STORAGE_KEY)).toBe('en');
    expect(screen.getByRole('button', { name: 'Переключить на русский' })).toBeInTheDocument();
    expect(document.title).toBe('Test Person');
  });

  it('keeps the printed tape when the language changes', async () => {
    mockContent();
    render(<App />);
    await screen.findByRole('heading', { name: 'Тест Тестов' });
    fireEvent.click(screen.getByRole('button', { name: 'Навыки' }));
    expect(await screen.findByText('Навыки', { selector: '.piece *' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));

    expect(await screen.findByRole('heading', { name: 'Test Person' })).toBeInTheDocument();
    expect(screen.getByText('Skills', { selector: '.piece *' })).toBeInTheDocument();
    expect(document.querySelectorAll('[data-chunk]')).toHaveLength(2);
  });

  it('names the tab after the person and the section', async () => {
    mockContent();
    window.history.replaceState(null, '', '/experience');
    render(<App />);

    await screen.findAllByText('Тест Тестов');
    await waitFor(() => expect(document.title).toBe('Опыт — Тест Тестов'));
  });

  it('names the tab in the chosen language while content is loading', async () => {
    window.localStorage.setItem(LANG_STORAGE_KEY, 'en');
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    );
    window.history.replaceState(null, '', '/');
    render(<App />);

    await waitFor(() => expect(document.title).toBe('Danil Dmitriev'));
  });

  it('shows the refusal receipt for an unknown address', async () => {
    mockContent();
    window.history.replaceState(null, '', '/missing');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Тест Тестов' })).toBeInTheDocument();
    expect(screen.getByText('GET /missing')).toBeInTheDocument();
    expect(document.querySelector('[data-chunk]')).toHaveAttribute('data-chunk', 'refusal');
  });

  it('offers a retry when the api is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('offline'))),
    );
    render(<App />);

    expect(await screen.findByRole('button', { name: 'Повторить' })).toBeInTheDocument();
  });
});
