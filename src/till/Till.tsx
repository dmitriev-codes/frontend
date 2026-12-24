import { useCallback, useRef, useState } from 'react';
import { useContent } from '../api/content';
import { totalSteps } from '../api/pdf';
import type { Published } from '../api/types';
import { getAppConfig } from '../config';
import { useI18n } from '../shell/i18n';
import type { FeedHandle } from '../shell/Feed';
import { Kassa } from '../shell/Kassa';
import { Key, Keys } from '../shell/parts';
import { WithContent } from '../shell/Receipt';
import { useRouter } from '../shell/routerContext';
import { useSideways } from '../shell/sideways';
import { Tape } from '../shell/Tape';
import { Board } from './Board';
import { ChunkPiece, ReceiptPiece, RefusalPiece } from './chunks';
import { usePrinter, type Chunk, type NewChunk } from './printer';
import { entryFor } from './routes';
import { useTear } from './Tear';
import { usePdf, type PdfResult } from './usePdf';
import './till.css';

/**
 * Один экран: табло, клавиатура и ссылки слева, лента справа.
 * Клавиша печатает свой кусок в конец ленты; готовые куски идут через один принтер по очереди.
 */
export function Till() {
  const { t, lang } = useI18n();
  const { path } = useRouter();
  const { state } = useContent();
  const [entry] = useState(() => entryFor(path));
  const { printed, sheet, torn, add, done, tear: tearTape, refeed } = usePrinter(entry.chunks);
  const feed = useRef<FeedHandle>(null);
  const [place, setPlace] = useState(entry.place);
  const nextId = useRef(entry.chunks.length + 1);

  const published: Published | null = state.status === 'ready' ? state.published : null;
  const jobs = published?.content.jobs.length ?? 0;

  // кусок, нажатый до того, как человек начал листать сам, остаётся в принтере и выходит,
  // когда тот долистает до конца (§3 п.7, п.8); кусок, которого ждали (PDF), — ещё и если
  // после его нажатия нажата другая клавиша
  const pressedAt = useRef(new Map<number, number>());
  const press = useCallback((): number => {
    const id = nextId.current++;
    pressedAt.current.set(id, performance.now());
    return id;
  }, []);
  const stay = useRef(new Map<number, boolean>());
  const stays = (chunk: Chunk): boolean => {
    let decided = stay.current.get(chunk.id);
    if (decided === undefined) {
      const at = pressedAt.current.get(chunk.id) ?? 0;
      decided = feed.current?.touchedSince(at) ?? false;
      stay.current.set(chunk.id, decided);
    }
    return decided;
  };

  const pdfId = useRef(0);
  const onPdf = useCallback(
    ({ build, failed }: PdfResult) => add({ id: pdfId.current, kind: 'pdf', build, failed }),
    [add],
  );
  const pdf = usePdf(getAppConfig().apiUrl, lang, onPdf);

  const print = (chunk: NewChunk) => add({ ...chunk, id: press() });

  const experience = () => {
    if (!jobs) return;
    const job = place % jobs;
    setPlace(job + 1);
    print({ kind: 'experience', job });
  };

  const buildPdf = () => {
    if (pdf.running) return;
    pdfId.current = press();
    pdf.start();
  };

  const tearOff = useTear();
  const tear = () =>
    tearOff(() => {
      pdf.cancel();
      tearTape();
      stay.current.clear();
      pressedAt.current.clear();
      setPlace(0);
    }, refeed);

  const progress = pdf.progress;
  const tearKey = printed.length ? (
    <Key className="app-tear" onClick={tear}>
      {t('key.tear')}
    </Key>
  ) : null;

  const sideways = useSideways();

  return (
    <Kassa
      onFed={done}
      feed={feed}
      tear={sideways ? tearKey : null}
      board={
        <Board
          key={published?.lang}
          lines={published?.content.board ?? []}
          tear={sideways ? null : tearKey}
        />
      }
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
            <Tape key={sheet}>
              {torn ? null : entry.base === 'refusal' ? (
                <RefusalPiece published={data} path={path} />
              ) : (
                <ReceiptPiece published={data} />
              )}
              {printed.map((chunk) => (
                <div
                  key={chunk.id}
                  id={`chunk-${chunk.id}`}
                  className="chunk"
                  data-stay={stays(chunk) || undefined}
                >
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
