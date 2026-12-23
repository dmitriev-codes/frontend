import { useEffect, useState } from 'react';
import { useContent } from '../../api/content';
import type { BoardLine, Published } from '../../api/types';
import { tokens } from '../../design';
import { formatPeriod, formatDuration, totalMonths } from '../../shell/dates';
import { useI18n } from '../../shell/i18n';
import { Kassa } from '../../shell/Kassa';
import { CutKey, Display, NextButton, SectionKeys, Status } from '../../shell/parts';
import { ReceiptHead, WithContent } from '../../shell/Receipt';
import { Line, Piece, Row, Rule, Tape } from '../../shell/Tape';

/** Строки табло главной: меняются раз в tokens.timing.rotate, под курсором и фокусом стоят. */
function Board({ lines }: { readonly lines: readonly BoardLine[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = lines.length;

  useEffect(() => {
    if (paused || count < 2) return;
    const timer = window.setInterval(
      () => setIndex((value) => (value + 1) % count),
      tokens.timing.rotate,
    );
    return () => window.clearInterval(timer);
  }, [paused, count]);

  const current = index % count;
  if (!lines[current]) return null;

  return (
    <div
      className="home-board"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* все строки в одной клетке, видна текущая: высота табло — по самой высокой, смена строки ничего не двигает */}
      <div className="home-lines">
        {lines.map((line, number) => (
          <div key={number} hidden={number !== current} className="home-line">
            <Display text={line.text} source={line.source} />
          </div>
        ))}
      </div>
      <Status
        left={`${current + 1} / ${count}`}
        right={
          count > 1 ? (
            <NextButton onClick={() => setIndex((value) => (value + 1) % count)} />
          ) : undefined
        }
      />
    </div>
  );
}

function HomeTape({ published }: { readonly published: Published }) {
  const { t, lang } = useI18n();
  const { jobs, achievements } = published.content;
  return (
    <Tape>
      <Piece head>
        <ReceiptHead published={published} />
        {jobs.map((job) => (
          <Line key={job.id} aside={formatPeriod(job.start_date, job.end_date, t('date.now'))}>
            {job.short_name || job.company}
          </Line>
        ))}
        <Rule />
        <Row
          kind="total"
          left={t('receipt.total')}
          right={formatDuration(totalMonths(jobs), lang)}
        />
        <Rule />
        {achievements.length ? (
          <>
            {achievements.map((item) => (
              <Row
                key={item.text}
                left={item.title || item.text}
                right={item.result || undefined}
              />
            ))}
            <Rule />
          </>
        ) : null}
      </Piece>
    </Tape>
  );
}

export function Home() {
  const { state } = useContent();
  const published = state.status === 'ready' ? state.published : null;
  const lines = published?.content.board.filter((line) => line.screen === 'home') ?? [];
  const fallback = published
    ? [{ screen: 'home', text: published.content.profile.position, source: '', job_id: null }]
    : [];

  return (
    <Kassa
      display={<Board key={published?.lang} lines={lines.length ? lines : fallback} />}
      footer={
        <SectionKeys except="home">
          <CutKey />
        </SectionKeys>
      }
      tape={<WithContent>{(data) => <HomeTape published={data} />}</WithContent>}
    />
  );
}
