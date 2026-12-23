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
import { Display, Key, Keys, Nav, Status } from '../../shell/parts';
import { WithContent } from '../../shell/Receipt';
import { Company, Item, Piece, Row, Rule, Tape, Text, Wordmark } from '../../shell/Tape';
import { emailOf, telegramOf } from '../contact/contacts';
import { EmailRow, TelegramContact } from '../contact/parts';
import { placeKeys } from './places';
import { useActiveOnScroll } from './useActiveOnScroll';
import './experience.css';

const jobPieceId = (job: Job) => `job-${job.id}`;

/** --print-head и --print из design/tokens/tokens.css: куски печатаются по одному, следующий — после предыдущего. */
const PRINT_HEAD_MS = 1500;
const PRINT_MS = 800;
const pieceDelay = (index: number) => PRINT_HEAD_MS + PRINT_MS * index;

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
    <Piece id={jobPieceId(job)} delay={pieceDelay(index)}>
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

function ExperienceTape({ content }: { readonly content: Content }) {
  const { t, lang } = useI18n();
  const { profile, jobs, achievements } = content;
  const total = formatDuration(totalMonths(jobs), lang);
  const telegram = telegramOf(content);
  const email = emailOf(content);

  return (
    <Tape end={pieceDelay(jobs.length + 1)}>
      <Piece head>
        <Wordmark nickname={profile.nickname} name={profile.name} role={profile.position} small />
        <Rule />
        <Row kind="title" left={t('exp.total')} right={total} />
        <Row left={t('exp.updated')} right={formatLongDate(profile.resume_updated_at, lang)} />
        <Rule double />
      </Piece>
      {jobs.map((job, index) => (
        <JobPiece key={job.id} job={job} index={index} count={jobs.length} />
      ))}
      <Piece delay={pieceDelay(jobs.length)}>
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

/** «Опыт»: опыт одной лентой, места печатаются по одному, клавиши мест прокручивают к месту, табло следует за лентой. */
export function ExperienceScreen() {
  const { t, lang } = useI18n();
  const { state } = useContent();
  const content = state.status === 'ready' ? state.published.content : null;
  const jobs = content?.jobs ?? [];
  const { active, scrollTo } = useActiveOnScroll(jobs.map(jobPieceId));
  const { keys, layout } = placeKeys(jobs);
  const total = content ? formatDuration(totalMonths(jobs), lang) : '';
  const board = content ? boardFor(content, jobs[active], t('date.now')) : null;

  return (
    <Kassa
      className="screen-experience no-display-mobile"
      title={content ? `${t('exp.title')}: ${total}` : t('exp.title')}
      display={
        board ? <Display text={board.text} source={board.source} scale="experience" live /> : null
      }
      status={<Status left={t('exp.title')} right={<span>{total}</span>} />}
      controls={
        keys.length ? (
          <div className={`places ${layout}`}>
            <Keys list label={t('exp.title')}>
              {keys.map((job, index) => (
                <Key
                  key={job.id}
                  on={index === active}
                  note={formatPeriod(job.start_date, job.end_date, t('date.now'))}
                  onClick={() => scrollTo(index)}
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
        <WithContent>{(published) => <ExperienceTape content={published.content} />}</WithContent>
      }
    />
  );
}
