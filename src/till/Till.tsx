import { useCallback, useEffect, useRef, useState } from 'react';
import { useContent } from '../api/content';
import { totalSteps } from '../api/pdf';
import type { Published } from '../api/types';
import { getAppConfig } from '../config';
import { useI18n } from '../shell/i18n';
import { Kassa } from '../shell/Kassa';
import { Key, Keys } from '../shell/parts';
import { WithContent } from '../shell/Receipt';
import { useRouter } from '../shell/routerContext';
import { Tape } from '../shell/Tape';
import { Board } from './Board';
import { ChunkPiece, ReceiptPiece, RefusalPiece } from './chunks';
import { usePrinter, type NewChunk } from './printer';
import { entryFor } from './routes';
import { usePdf, type PdfResult } from './usePdf';
import './till.css';

/** Время печати куска: --print из design/tokens/tokens.css («.8s steps(14)»), без анимации — сразу. */
function printTime(): number {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 0;
  const value = getComputedStyle(document.documentElement).getPropertyValue('--print');
  const seconds = Number.parseFloat(value);
  return Number.isFinite(seconds) ? seconds * 1000 : 800;
}

/** Положение прокрутки в момент нажатия: если к готовности куска оно другое, человек читает сам. */
interface Follow {
  readonly id: number;
  /** Прокрутка в момент нажатия; NaN у кусков, напечатанных при входе по адресу. */
  readonly y: number;
  /** Кусок, которого пришлось ждать (PDF): к нему идём, только если человек ничего не делал (§3 п.8). */
  readonly waited: boolean;
}

function scrollToChunk(id: number) {
  document.getElementById(`chunk-${id}`)?.scrollIntoView({ block: 'start' });
}

/**
 * Один экран: табло, клавиатура и ссылки слева, лента справа.
 * Клавиша печатает свой кусок в конец ленты; готовые куски идут через один принтер по очереди.
 */
export function Till() {
  const { t, lang } = useI18n();
  const { path } = useRouter();
  const { state } = useContent();
  const [entry] = useState(() => entryFor(path));
  const [printMs] = useState(printTime);
  const { printed, add, tear: tearTape } = usePrinter(entry.chunks, printMs);
  const [place, setPlace] = useState(entry.place);
  const nextId = useRef(entry.chunks.length + 1);
  const follow = useRef<Follow | null>(
    entry.focus === null ? null : { id: entry.focus, y: Number.NaN, waited: false },
  );

  const published: Published | null = state.status === 'ready' ? state.published : null;
  const jobs = published?.content.jobs.length ?? 0;

  const press = useCallback((waited = false): number => {
    const id = nextId.current++;
    follow.current = { id, y: window.scrollY, waited };
    return id;
  }, []);

  const pdfId = useRef(0);
  const onPdf = useCallback(
    ({ build, failed }: PdfResult) => add({ id: pdfId.current, kind: 'pdf', build, failed }),
    [add],
  );
  const pdf = usePdf(getAppConfig().apiUrl, lang, onPdf);

  // напечатан кусок последнего нажатия: лента идёт к его началу (§3 п.5);
  // ждущий кусок — только если после нажатия человек ничего не нажимал и не прокручивал (§3 п.8)
  const last = printed.at(-1);
  useEffect(() => {
    const target = follow.current;
    if (!last || !target || target.id !== last.id || Number.isNaN(target.y)) return;
    if (!target.waited || Math.abs(window.scrollY - target.y) < 2) scrollToChunk(last.id);
    follow.current = null;
  }, [last]);

  // вход по /experience, /resume, /contact: лента стоит на начале куска, когда он появился
  const ready = published !== null;
  useEffect(() => {
    const target = follow.current;
    if (!ready || !target || !Number.isNaN(target.y)) return;
    scrollToChunk(target.id);
    follow.current = null;
  }, [ready]);

  const print = (chunk: NewChunk) => add({ ...chunk, id: press() });

  const experience = () => {
    if (!jobs) return;
    const job = place % jobs;
    setPlace(job + 1);
    print({ kind: 'experience', job });
  };

  const buildPdf = () => {
    if (pdf.running) return;
    pdfId.current = press(true);
    pdf.start();
  };

  const tear = () => {
    pdf.cancel();
    tearTape();
    setPlace(0);
    follow.current = null;
  };

  const progress = pdf.progress;
  const tearKey = printed.length ? (
    <Key className="app-tear" onClick={tear}>
      {t('key.tear')}
    </Key>
  ) : null;

  return (
    <Kassa
      board={<Board key={published?.lang} lines={published?.content.board ?? []} tear={tearKey} />}
      controls={
        <Keys label={t('keys.label')}>
          <Key note={jobs ? `${place}/${jobs}` : undefined} onClick={experience}>
            {t('key.experience')}
          </Key>
          <Key onClick={() => print({ kind: 'skills' })}>{t('key.skills')}</Key>
          <Key onClick={() => print({ kind: 'about' })}>{t('key.about')}</Key>
          <Key
            aria-busy={pdf.running || undefined}
            note={progress ? `${progress.steps.length}/${totalSteps(progress)}` : undefined}
            onClick={buildPdf}
          >
            {t('key.pdf')}
          </Key>
          <Key onClick={() => print({ kind: 'json' })}>{t('key.json')}</Key>
          <Key onClick={() => print({ kind: 'contact' })}>{t('key.contact')}</Key>
        </Keys>
      }
      tape={
        <WithContent>
          {(data) => (
            <Tape>
              {entry.base === 'refusal' ? (
                <RefusalPiece published={data} path={path} />
              ) : (
                <ReceiptPiece published={data} />
              )}
              {printed.map((chunk) => (
                <div key={chunk.id} id={`chunk-${chunk.id}`} className="chunk">
                  <ChunkPiece chunk={chunk} content={data.content} />
                </div>
              ))}
            </Tape>
          )}
        </WithContent>
      }
    />
  );
}
