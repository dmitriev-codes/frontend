import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Build, StepKey } from '../api/pdf';
import { tokens } from '../design';
import { makeContent, makeJob, renderScreen } from './testing';
import { Till } from './Till';

/** --print по умолчанию: столько печатается один кусок. */
const PRINT_MS = 800;

const tape = () => screen.getByRole('region', { name: 'Чек' });
const keys = () => screen.getByRole('group', { name: 'Клавиши' });
const key = (name: RegExp) => within(keys()).getByRole('button', { name });
const chunks = () =>
  [...tape().querySelectorAll<HTMLElement>('[data-chunk]')].map((item) => item.dataset.chunk);

async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('клавиатура', () => {
  it('шесть клавиш в порядке ТЗ, ссылок на страницы сайта нет', () => {
    renderScreen(<Till />, makeContent());
    expect(
      within(keys())
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['Опыт0/4', 'Навыки', 'Обо мне', 'PDF', 'JSON', 'Написать']);
    for (const link of screen.getAllByRole('link')) {
      expect(link.getAttribute('href')).not.toMatch(/^\/(experience|resume|contact)?$/);
    }
  });

  it('исходный чек: места работы короткими именами, «Оторвать чек» нет', () => {
    renderScreen(<Till />, makeContent());
    expect(chunks()).toEqual(['receipt']);
    expect(within(tape()).getByText('К1')).toBeInTheDocument();
    expect(within(tape()).queryByText('Компания 1')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Оторвать чек' })).toBeNull();
  });

  it('«Опыт» печатает по одному месту по кругу, счётчик растёт', async () => {
    renderScreen(<Till />, makeContent());
    for (let press = 1; press <= 5; press += 1) {
      fireEvent.click(key(/^Опыт/));
      await flush(PRINT_MS);
    }
    const places = within(tape()).getAllByRole('heading', { level: 2 });
    expect(places.map((item) => item.textContent)).toEqual([
      'Компания 1',
      'Компания 2',
      'Компания 3',
      'Компания 4',
      'Компания 1',
    ]);
    expect(key(/^Опыт/)).toHaveTextContent('1/4');
    // перед первым местом строка «Опыт работы», контактов в конце нет
    expect(within(tape()).getAllByText('Опыт работы')).toHaveLength(2);
    expect(within(tape()).queryByText('@dmitriev_work')).toBeNull();
    expect(within(tape()).getAllByText('Обязанности и достижения')).toHaveLength(5);
  });

  it('мест больше четырёх: клавиша одна, меняется число', () => {
    const jobs = [1, 2, 3, 4, 5, 6].map((id) => makeJob(id));
    renderScreen(<Till />, makeContent({ jobs }));
    expect(key(/^Опыт/)).toHaveTextContent('0/6');
  });

  it('повторы печатаются в конец, напечатанное раньше остаётся', async () => {
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Навыки/));
    await flush(PRINT_MS);
    const first = tape().querySelector('[data-chunk="skills"]');
    fireEvent.click(key(/^Обо мне/));
    await flush(PRINT_MS);
    fireEvent.click(key(/^Навыки/));
    await flush(PRINT_MS);
    expect(chunks()).toEqual(['receipt', 'skills', 'about', 'skills']);
    expect(tape().querySelector('[data-chunk="skills"]')).toBe(first);
    expect(within(tape()).getAllByText('Python, Redis')).toHaveLength(2);
    expect(within(tape()).getByText('Абзац о себе.')).toBeInTheDocument();
    // в конце «Обо мне» строки об образовании
    expect(
      within(tape()).getByText('Казанский федеральный университет, Казань'),
    ).toBeInTheDocument();
  });

  it('один принтер: два быстрых нажатия дают два куска по очереди', async () => {
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Написать/));
    fireEvent.click(key(/^JSON/));
    await flush();
    expect(chunks()).toEqual(['receipt', 'contact']);
    expect(key(/^JSON/)).toBeEnabled();
    await flush(PRINT_MS);
    expect(chunks()).toEqual(['receipt', 'contact', 'json']);
  });

  it('«Написать»: Telegram с подписью и QR, почта, языки; ссылки наружу в новой вкладке', async () => {
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Написать/));
    await flush();
    const piece = tape().querySelector<HTMLElement>('[data-chunk="contact"]')!;
    const [telegram] = within(piece).getAllByRole('link');
    expect(telegram).toHaveAttribute('href', 'https://t.me/dmitriev_work');
    expect(telegram).toHaveAttribute('target', '_blank');
    expect(within(piece).getByText('предпочитаемый способ связи')).toBeInTheDocument();
    expect(within(piece).getByRole('img', { name: /QR-код/ })).toBeInTheDocument();
    expect(within(piece).getByText('work.danil.dmitriev@gmail.com')).toHaveAttribute(
      'href',
      'mailto:work.danil.dmitriev@gmail.com',
    );
    expect(within(piece).getByText('Родной')).toBeInTheDocument();
  });

  it('«JSON»: curl на адрес JSON резюме и ссылка в новой вкладке', async () => {
    renderScreen(<Till />, makeContent(), 'en');
    fireEvent.click(within(screen.getByRole('group', { name: 'Keys' })).getByText('JSON'));
    await flush();
    const href = `${window.location.origin}/api/resume.json?lang=en`;
    expect(screen.getByText(`curl ${href}`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open JSON' })).toHaveAttribute('href', href);
    expect(screen.getByRole('link', { name: 'Open JSON' })).toHaveAttribute('target', '_blank');
  });

  it('«Оторвать чек» возвращает исходный чек и счётчик «0/4»', async () => {
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Опыт/));
    fireEvent.click(key(/^Навыки/));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Оторвать чек' }));
    await flush(PRINT_MS * 2);
    expect(chunks()).toEqual(['receipt']);
    expect(key(/^Опыт/)).toHaveTextContent('0/4');
    expect(screen.queryByRole('button', { name: 'Оторвать чек' })).toBeNull();
  });
});

describe('табло', () => {
  it('все строки board по кругу, счётчик 1/N, «Дальше» нет', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    const content = makeContent();
    renderScreen(
      <Till />,
      makeContent({
        board: [
          { screen: 'home', text: 'Строка главной', source: 'К1, 2011', job_id: 1 },
          ...content.board,
        ],
      }),
    );
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Дальше' })).toBeNull();
    fireEvent.click(key(/^Навыки/));
    expect(screen.getByText('1/2')).toBeInTheDocument();
    await flush(tokens.timing.rotate);
    expect(screen.getByText('2/2')).toBeInTheDocument();
    expect(screen.getByText('Строка табло первого места').closest('[hidden]')).toBeNull();
  });
});

describe('адреса', () => {
  it('/experience: первое место, на клавише «1/4»', () => {
    window.history.replaceState(null, '', '/experience');
    renderScreen(<Till />, makeContent());
    expect(chunks()).toEqual(['receipt', 'experience']);
    expect(within(tape()).getByRole('heading', { name: 'Компания 1' })).toBeInTheDocument();
    expect(key(/^Опыт/)).toHaveTextContent('1/4');
  });

  it('/resume: «Обо мне» и «Навыки», сборка PDF сама не запускается', () => {
    window.history.replaceState(null, '', '/resume');
    renderScreen(<Till />, makeContent());
    expect(chunks()).toEqual(['receipt', 'about', 'skills']);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('/contact: кусок «Написать»', () => {
    window.history.replaceState(null, '', '/contact');
    renderScreen(<Till />, makeContent());
    expect(chunks()).toEqual(['receipt', 'contact']);
  });

  it('неизвестный адрес: чек «отказ», клавиатура работает', async () => {
    window.history.replaceState(null, '', '/missing');
    renderScreen(<Till />, makeContent());
    expect(chunks()).toEqual(['refusal']);
    expect(within(tape()).getByText('GET /missing')).toBeInTheDocument();
    fireEvent.click(key(/^Навыки/));
    await flush();
    expect(chunks()).toEqual(['refusal', 'skills']);
  });

  it('нажатие не меняет адрес', async () => {
    window.history.replaceState(null, '', '/contact');
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Опыт/));
    await flush();
    expect(window.location.pathname).toBe('/contact');
  });
});

describe('ссылки', () => {
  it('первая — «Резюме»: PDF на языке сайта в новой вкладке', () => {
    renderScreen(<Till />, makeContent(), 'en');
    const links = within(screen.getByRole('navigation', { name: 'Links' })).getAllByRole('link');
    expect(links[0]).toHaveTextContent('Resume');
    expect(links[0]).toHaveAttribute('href', '/api/resume.pdf?lang=en');
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[1]).toHaveTextContent('Telegram');
  });

  it('пока данных нет, чек печатается, а не пустой экран', () => {
    renderScreen(<Till />, null);
    expect(screen.getByRole('status')).toHaveTextContent('Печать…');
  });
});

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
    steps: FULL.slice(0, steps).map((step) => ({ key: step, at: '2026-12-23T10:00:00Z' })),
    url: done ? '/api/resume/files/3/ru.pdf' : null,
    filename: done ? 'resume.pdf' : null,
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

describe('PDF', () => {
  it('пока идёт сборка: счётчик на клавише, на ленте ничего, остальные клавиши печатают', async () => {
    fetchMock
      .mockReturnValueOnce(reply(build(1, { state: 'pending' }), 202))
      .mockReturnValueOnce(reply(build(4)))
      .mockReturnValueOnce(reply(build(7)));
    renderScreen(<Till />, makeContent());

    fireEvent.click(key(/^PDF/));
    expect(key(/^PDF/)).toHaveAttribute('aria-busy', 'true');
    await flush();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/resume/pdf?lang=ru',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(key(/^PDF/)).toHaveTextContent('1/7');
    expect(within(tape()).queryByText('Запрос принят')).toBeNull();

    fireEvent.click(key(/^Навыки/));
    fireEvent.click(key(/^PDF/));
    await flush(tokens.timing.pdfStep);
    expect(chunks()).toEqual(['receipt', 'skills']);
    expect(key(/^PDF/)).toHaveTextContent('4/7');

    await flush(tokens.timing.pdfStep);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await flush(PRINT_MS);
    expect(chunks()).toEqual(['receipt', 'skills', 'pdf']);
    expect(key(/^PDF/)).not.toHaveAttribute('aria-busy');
    expect(key(/^PDF/)).toHaveTextContent(/^PDF$/);
    expect(within(tape()).getByText('7 FastAPI')).toBeInTheDocument();
    expect(within(tape()).getByText('заново')).toBeInTheDocument();
    const open = within(tape()).getByRole('link', { name: 'Открыть resume.pdf' });
    expect(open).toHaveAttribute('href', `${window.location.origin}/api/resume/files/3/ru.pdf`);
    expect(open).toHaveAttribute('target', '_blank');
  });

  it('из кэша кусок с тремя шагами печатается сразу', async () => {
    fetchMock.mockReturnValueOnce(
      reply(
        build(0, {
          state: 'done',
          cached: true,
          steps: (['accepted', 'cache_check', 'link_issued'] as const).map((step) => ({
            key: step,
            at: '2026-12-23T10:00:00Z',
          })),
          url: '/api/resume/files/3/ru.pdf',
        }),
      ),
    );
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^PDF/));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(chunks()).toEqual(['receipt', 'pdf']);
    expect(within(tape()).getByText('из кэша')).toBeInTheDocument();
    expect(within(tape()).getByText('Файл в кэше')).toBeInTheDocument();
    expect(within(tape()).getByText('3 FastAPI')).toBeInTheDocument();
  });

  it('отказ сборки и лимит: кусок «Не удалось», клавиша снова обычная', async () => {
    fetchMock
      .mockReturnValueOnce(reply(build(2, { state: 'failed', error: 'build_failed' }), 202))
      .mockReturnValueOnce(reply({ detail: 'too many requests' }, 429));
    renderScreen(<Till />, makeContent());

    fireEvent.click(key(/^PDF/));
    await flush(PRINT_MS);
    expect(chunks()).toEqual(['receipt', 'pdf']);
    expect(within(tape()).getByText('Не удалось')).toBeInTheDocument();
    expect(key(/^PDF/)).not.toHaveAttribute('aria-busy');

    fireEvent.click(key(/^PDF/));
    await flush(PRINT_MS);
    expect(chunks()).toEqual(['receipt', 'pdf', 'pdf']);
    expect(within(tape()).getByText('Слишком часто, подождите')).toBeInTheDocument();
  });

  it('«Оторвать чек» отменяет идущую сборку', async () => {
    fetchMock.mockReturnValueOnce(reply(build(1, { state: 'pending' }), 202));
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Навыки/));
    fireEvent.click(key(/^PDF/));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Оторвать чек' }));
    await flush(tokens.timing.pdfStep * 3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(chunks()).toEqual(['receipt']);
    expect(key(/^PDF/)).not.toHaveAttribute('aria-busy');
  });

  it('язык сборки как у сайта', async () => {
    fetchMock.mockReturnValueOnce(reply(build(7, { lang: 'en' }), 202));
    renderScreen(<Till />, makeContent(), 'en');
    fireEvent.click(within(screen.getByRole('group', { name: 'Keys' })).getByText('PDF'));
    await flush();
    expect(fetchMock).toHaveBeenLastCalledWith('/api/resume/pdf?lang=en', expect.anything());
    expect(screen.getByText('Request accepted')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open resume.pdf' })).toBeInTheDocument();
  });
});

describe('прокрутка', () => {
  let scrolled: string[];

  beforeEach(() => {
    scrolled = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolled.push(this.id);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  });

  it('клавиша: лента идёт к началу куска, даже если страницу прокрутили', async () => {
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Навыки/));
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 500 });
    await flush(PRINT_MS);
    expect(scrolled).toEqual(['chunk-1']);
  });

  it('куски в очереди: лента идёт к каждому, когда он начинает печататься', async () => {
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Навыки/));
    fireEvent.click(key(/^Обо мне/));
    await flush(PRINT_MS * 2);
    expect(scrolled).toEqual(['chunk-1', 'chunk-2']);
  });

  it('PDF: если после нажатия прокрутили, кусок молча допечатывается', async () => {
    let finish: (value: Response) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => (finish = resolve)));
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^PDF/));
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 300 });
    finish(await reply(build(7)));
    await flush(PRINT_MS);
    expect(chunks()).toEqual(['receipt', 'pdf']);
    expect(scrolled).toEqual([]);
  });
});

describe('язык', () => {
  const printedChunks = () =>
    [...document.querySelectorAll<HTMLElement>('[data-chunk]')].map((item) => item.dataset.chunk);

  it('подписи на английском, содержимое как пришло из API', async () => {
    renderScreen(<Till />, makeContent(), 'en');
    const group = screen.getByRole('group', { name: 'Keys' });
    expect(
      within(group)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['Experience0/4', 'Skills', 'About me', 'PDF', 'JSON', 'Contact']);
    fireEvent.click(within(group).getByRole('button', { name: /^Experience/ }));
    await flush();
    expect(screen.getByRole('heading', { level: 2, name: 'Компания 1' })).toBeInTheDocument();
    expect(screen.getByText('Пункт 1.1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tear off receipt' })).toBeInTheDocument();
  });

  it('смена языка ленту не сбрасывает', async () => {
    renderScreen(<Till />, makeContent());
    fireEvent.click(key(/^Навыки/));
    fireEvent.click(key(/^Написать/));
    await flush(PRINT_MS * 2);
    expect(printedChunks()).toEqual(['receipt', 'skills', 'contact']);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));
    expect(screen.getByRole('group', { name: 'Keys' })).toBeInTheDocument();
    expect(printedChunks()).toEqual(['receipt', 'skills', 'contact']);
  });
});

describe('«Написать» без Telegram в API', () => {
  it('остаётся почта', async () => {
    const content = makeContent();
    renderScreen(
      <Till />,
      makeContent({ contacts: content.contacts.filter((item) => item.kind === 'email') }),
    );
    fireEvent.click(key(/^Написать/));
    await flush();
    const piece = tape().querySelector<HTMLElement>('[data-chunk="contact"]')!;
    expect(within(piece).queryByText('@dmitriev_work')).toBeNull();
    expect(within(piece).getByText('work.danil.dmitriev@gmail.com')).toHaveAttribute(
      'href',
      'mailto:work.danil.dmitriev@gmail.com',
    );
  });
});
