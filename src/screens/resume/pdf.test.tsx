import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Build, StepKey } from '../../api/pdf';
import { tokens } from '../../design';
import { makeContent, renderScreen } from '../contact/testing';
import { ResumeScreen } from './ResumeScreen';

const FULL: StepKey[] = [
  'accepted',
  'cache_check',
  'queued',
  'worker_started',
  'data_loaded',
  'file_ready',
  'link_issued',
];

function build(steps: number, overrides: Partial<Build> = {}): Build {
  const done = steps === FULL.length;
  return {
    job_id: 'job-1',
    state: done ? 'done' : 'running',
    cached: false,
    version: 3,
    lang: 'ru',
    steps: FULL.slice(0, steps).map((key) => ({ key, at: '2026-12-23T10:00:00Z' })),
    url: done ? '/api/resume/files/3/ru.pdf' : null,
    filename: done ? 'Данил Дмитриев — Резюме.pdf' : null,
    error: null,
    ...overrides,
  };
}

function reply(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

const tape = () => screen.getByRole('region', { name: 'Чек' });
const pdfKey = () => screen.getByRole('button', { name: 'Собрать PDF' });

async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  Element.prototype.scrollIntoView = vi.fn();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Собрать PDF', () => {
  it('печатает шаги по мере того, как их отдаёт API, и даёт ссылку на файл', async () => {
    fetchMock
      .mockReturnValueOnce(reply(build(1, { state: 'pending' }), 202))
      .mockReturnValueOnce(reply(build(4)))
      .mockReturnValueOnce(reply(build(7)));
    renderScreen(<ResumeScreen />, makeContent());

    fireEvent.click(pdfKey());
    await flush();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/resume/pdf?lang=ru',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(within(tape()).getByText('Запрос принят')).toBeInTheDocument();
    expect(within(tape()).queryByText('Файла в кэше нет')).toBeNull();
    expect(screen.getByText('шаг 1 из 7')).toBeInTheDocument();
    expect(pdfKey()).toBeDisabled();

    await flush(tokens.timing.pdfStep);
    expect(fetchMock).toHaveBeenLastCalledWith('/api/resume/pdf/job-1', expect.anything());
    expect(within(tape()).getByText('4 Celery')).toBeInTheDocument();
    expect(within(tape()).getByText('Воркер взял задачу')).toBeInTheDocument();
    expect(screen.getByText('шаг 4 из 7')).toBeInTheDocument();

    await flush(tokens.timing.pdfStep);
    expect(within(tape()).getByText('7 FastAPI')).toBeInTheDocument();
    expect(within(tape()).getByText('заново')).toBeInTheDocument();
    expect(within(tape()).getByRole('link', { name: 'Открыть PDF' })).toHaveAttribute(
      'href',
      `${window.location.origin}/api/resume/files/3/ru.pdf`,
    );
    expect(screen.getByRole('link', { name: 'Открыть resume.pdf' })).toBeInTheDocument();
    expect(pdfKey()).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('из кэша три шага сразу из POST, без опроса', async () => {
    fetchMock.mockReturnValueOnce(
      reply(
        build(0, {
          state: 'done',
          cached: true,
          steps: (['accepted', 'cache_check', 'link_issued'] as const).map((key) => ({
            key,
            at: '2026-12-23T10:00:00Z',
          })),
          url: '/api/resume/files/3/ru.pdf',
          filename: 'resume.pdf',
        }),
        202,
      ),
    );
    renderScreen(<ResumeScreen />, makeContent());

    fireEvent.click(pdfKey());
    await flush(tokens.timing.pdfStep * 3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(within(tape()).getByText('из кэша')).toBeInTheDocument();
    expect(within(tape()).getByText('Файл в кэше')).toBeInTheDocument();
    expect(within(tape()).getByText('3 FastAPI')).toBeInTheDocument();
    expect(within(tape()).getByText('Файл отдан')).toBeInTheDocument();
    expect(within(tape()).queryByText('Задача в очереди')).toBeNull();
  });

  it('упавшая сборка и лимит запросов: «Не удалось», клавиша снова доступна', async () => {
    fetchMock
      .mockReturnValueOnce(reply(build(2, { state: 'failed', error: 'build_failed' }), 202))
      .mockReturnValueOnce(reply({ detail: 'too many requests' }, 429));
    renderScreen(<ResumeScreen />, makeContent());

    fireEvent.click(pdfKey());
    await flush();
    expect(screen.getAllByText('Не удалось').length).toBeGreaterThan(0);
    expect(pdfKey()).toBeEnabled();

    fireEvent.click(pdfKey());
    await flush();
    expect(screen.getAllByText('Слишком часто, подождите').length).toBeGreaterThan(0);
  });

  it('место под шаги занято заранее, а при повторной сборке прошлый чек стоит до ответа', async () => {
    let answer: (value: Response) => void = () => undefined;
    fetchMock
      .mockReturnValueOnce(reply(build(1, { state: 'pending' }), 202))
      .mockReturnValueOnce(reply(build(7)))
      .mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)));
    const { container } = renderScreen(<ResumeScreen />, makeContent());
    const reserved = () => container.querySelectorAll('.pdf-reserve .row').length;

    fireEvent.click(pdfKey());
    await flush();
    // шесть шагов и строка итога ждут своей очереди невидимыми
    expect(reserved()).toBe(7);

    await flush(tokens.timing.pdfStep);
    expect(container.querySelector('.pdf-reserve')).toBeNull();

    fireEvent.click(pdfKey());
    await flush();
    expect(within(tape()).getByText('7 FastAPI')).toBeInTheDocument();
    answer(new Response(JSON.stringify(build(1, { job_id: 'job-2' })), { status: 202 }));
    await flush();
    expect(within(tape()).queryByText('7 FastAPI')).toBeNull();
    expect(reserved()).toBe(7);
  });

  it('язык сборки как у экрана', async () => {
    fetchMock.mockReturnValueOnce(reply(build(7, { lang: 'en', filename: 'resume-en.pdf' }), 202));
    renderScreen(<ResumeScreen />, makeContent(), 'en');

    fireEvent.click(screen.getByRole('button', { name: 'Build PDF' }));
    await flush();
    expect(fetchMock).toHaveBeenLastCalledWith('/api/resume/pdf?lang=en', expect.anything());
    expect(screen.getByText('Request accepted')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open resume.pdf' })).toBeInTheDocument();
  });
});
