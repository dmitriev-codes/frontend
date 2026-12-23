import { useState } from 'react';
import { useContent } from '../../api/content';
import type { Content, Job } from '../../api/types';
import { AppLink } from '../../shell/AppLink';
import {
  formatDuration,
  formatLongDate,
  formatPeriod,
  periodMonths,
  totalMonths,
} from '../../shell/dates';
import { useI18n } from '../../shell/i18n';
import { Kassa } from '../../shell/Kassa';
import { Display, Key, Keys, Nav, NextButton, Status } from '../../shell/parts';
import { WithContent } from '../../shell/Receipt';
import { Company, Item, Piece, Row, Rule, Tape, Text, Wordmark } from '../../shell/Tape';
import { emailOf, telegramOf } from '../contact/contacts';
import { EmailRow, TelegramContact } from '../contact/parts';
import { pageOf, placeKeys } from './places';
import './experience.css';

/** --print-head и --print из design/tokens/tokens.css: шапка, затем место, затем итог с контактами. */
const PRINT_HEAD_MS = 1500;
const PRINT_MS = 800;

function siteLabel(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

function JobPiece({
  job,
  index,
  count,
}: {
  readonly job: Job;
  readonly index: number;
  readonly count: number;
}) {
  const { t, lang } = useI18n();
  return (
    <Piece delay={PRINT_HEAD_MS}>
      <Row
        kind="head"
        left={`${index + 1}/${count}`}
        right={formatDuration(periodMonths(job), lang, true)}
      />
      <Company>{job.company}</Company>
      <Row left={job.position} />
      <Row left={formatPeriod(job.start_date, job.end_date, t('date.now'))} />
      <Row
        left={job.city}
        right={
          job.website ? (
            <a href={job.website} rel="noopener">
              {siteLabel(job.website)}
            </a>
          ) : undefined
        }
      />
      <Rule />
      <Row kind="label" left={t('exp.project')} />
      <Text>{job.project}</Text>
      {job.items.length ? (
        <>
          <Rule />
          <Row kind="label" left={t('exp.items')} right={job.items.length} />
          {job.items.map((item, number) => (
            <Item key={number} n={number + 1}>
              {item}
            </Item>
          ))}
        </>
      ) : null}
      {job.extra_projects ? <Text>{job.extra_projects}</Text> : null}
      <Rule />
      <Row kind="label" left={t('exp.tech')} />
      <Text>{job.technologies}</Text>
      <Rule double />
    </Piece>
  );
}

function ExperienceTape({ content, index }: { readonly content: Content; readonly index: number }) {
  const { t, lang } = useI18n();
  const { profile, jobs, achievements } = content;
  const total = formatDuration(totalMonths(jobs), lang);
  const telegram = telegramOf(content);
  const email = emailOf(content);
  const job = jobs[index];

  return (
    <Tape end={PRINT_HEAD_MS + PRINT_MS * 2}>
      <Piece head>
        <Wordmark nickname={profile.nickname} name={profile.name} role={profile.position} small />
        <Rule />
        <Row kind="title" left={t('exp.total')} right={total} />
        <Row left={t('exp.updated')} right={formatLongDate(profile.resume_updated_at, lang)} />
        <Rule double />
      </Piece>
      {job ? <JobPiece job={job} index={index} count={jobs.length} /> : null}
      <Piece delay={PRINT_HEAD_MS + PRINT_MS}>
        <Row kind="total" left={t('receipt.total')} right={total} />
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
        <Row kind="title" left={t('contact.title')} />
        {telegram ? <TelegramContact telegram={telegram} /> : null}
        {email ? <EmailRow email={email} /> : null}
        <Rule />
        <AppLink className="tape-link" to="/resume">
          {t('contact.full')}
        </AppLink>
      </Piece>
    </Tape>
  );
}

/** Строка табло для места: выбранная Данилом в админке, а без неё — название места и годы. */
function boardFor(content: Content, job: Job | undefined, nowLabel: string) {
  if (!job) return null;
  const line = content.board.find((item) => item.screen === 'experience' && item.job_id === job.id);
  if (line) return { text: line.text, source: line.source };
  return {
    text: job.short_name || job.company,
    source: formatPeriod(job.start_date, job.end_date, nowLabel),
  };
}

/** Место из прямой ссылки /experience?job=<id>; без неё — первое (текущее). */
function jobFromUrl(jobs: readonly Job[]): number {
  const id = Number(new URLSearchParams(window.location.search).get('job'));
  const index = jobs.findIndex((job) => job.id === id);
  return index < 0 ? 0 : index;
}

/**
 * «Опыт» по решению kn-8564: на чеке одно место работы. Клавиша места отрывает прошлый чек
 * и печатает новый; страница не прокручивается к ленте и не прыгает, табло показывает место.
 */
export function ExperienceScreen() {
  const { t, lang } = useI18n();
  const { state } = useContent();
  const content = state.status === 'ready' ? state.published.content : null;
  const jobs = content?.jobs ?? [];
  const [chosen, setChosen] = useState<number | null>(null);
  const active = Math.min(chosen ?? jobFromUrl(jobs), Math.max(jobs.length - 1, 0));
  const [page, setPage] = useState<number | null>(null);
  const shown = page ?? pageOf(active);
  const { keys, first, pages, layout } = placeKeys(jobs, shown);
  const total = content ? formatDuration(totalMonths(jobs), lang) : '';
  const board = content ? boardFor(content, jobs[active], t('date.now')) : null;

  const choose = (index: number) => {
    const job = jobs[index];
    if (!job) return;
    setChosen(index);
    const url = new URL(window.location.href);
    url.searchParams.set('job', String(job.id));
    window.history.replaceState(window.history.state, '', url);
    // верх нового чека на виду: короткий чек после длинного не оставляет пустую прокрутку
    const receipt = document.getElementById('receipt');
    if (receipt && receipt.getBoundingClientRect().top < 0) receipt.scrollIntoView();
  };

  return (
    <Kassa
      className="screen-experience no-display-mobile"
      title={content ? `${t('exp.title')}: ${total}` : t('exp.title')}
      display={
        board ? <Display text={board.text} source={board.source} scale="experience" live /> : null
      }
      status={
        <Status
          left={t('exp.title')}
          right={
            pages > 1 ? (
              <span className="pages">
                {shown > 0 ? (
                  <button type="button" className="next" onClick={() => setPage(shown - 1)}>
                    {t('status.prev')}
                  </button>
                ) : null}
                {shown < pages - 1 ? <NextButton onClick={() => setPage(shown + 1)} /> : null}
              </span>
            ) : (
              <span>{total}</span>
            )
          }
        />
      }
      controls={
        keys.length ? (
          <div className={`places ${layout}`}>
            <Keys list label={t('exp.title')}>
              {keys.map((job, offset) => (
                <Key
                  key={job.id}
                  on={first + offset === active}
                  note={formatPeriod(job.start_date, job.end_date, t('date.now'))}
                  onClick={() => choose(first + offset)}
                >
                  {job.short_name || job.company}
                </Key>
              ))}
            </Keys>
          </div>
        ) : null
      }
      footer={<Nav />}
      tape={
        <WithContent>
          {(published) => (
            <ExperienceTape key={active} content={published.content} index={active} />
          )}
        </WithContent>
      }
    />
  );
}
