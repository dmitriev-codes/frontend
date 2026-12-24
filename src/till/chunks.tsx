import { Fragment, type ReactNode } from 'react';
import { fileHref, resumeJsonHref, type Build, type StepKey } from '../api/pdf';
import type { Content, Job, Published, Skill } from '../api/types';
import { getAppConfig } from '../config';
import { formatDuration, formatPeriod, periodMonths, totalMonths } from '../shell/dates';
import { useI18n, type MessageKey } from '../shell/i18n';
import { ReceiptHead } from '../shell/Receipt';
import { Company, Item, Line, Piece, Row, Rule, Text } from '../shell/Tape';
import { parseAbout } from './about';
import { EmailRow, TelegramContact } from './contact';
import { emailOf, telegramOf } from './contacts';
import type { Chunk } from './printer';

/** Исходный чек: ник, имя, должность, дата, места работы с датами, итог стажа, хакатон. */
export function ReceiptPiece({ published }: { readonly published: Published }) {
  const { t, lang } = useI18n();
  const { jobs, achievements } = published.content;
  return (
    <Piece head chunk="receipt">
      <ReceiptHead published={published} />
      {jobs.map((job) => (
        <Line key={job.id} aside={formatPeriod(job.start_date, job.end_date, t('date.now'))}>
          {job.short_name || job.company}
        </Line>
      ))}
      <Rule />
      <Row kind="total" left={t('receipt.total')} right={formatDuration(totalMonths(jobs), lang)} />
      <Rule />
      {achievements.length ? (
        <>
          {achievements.map((item) => (
            <Row key={item.text} left={item.title || item.text} right={item.result || undefined} />
          ))}
          <Rule />
        </>
      ) : null}
    </Piece>
  );
}

/** Чек «отказ» вместо исходного на неизвестный адрес. */
export function RefusalPiece({
  published,
  path,
}: {
  readonly published: Published;
  readonly path: string;
}) {
  const { t } = useI18n();
  return (
    <Piece head chunk="refusal">
      <ReceiptHead published={published} small kind="refusal" />
      <Row kind="label" left={<span className="request">{`GET ${path}`}</span>} right="404" />
      <Row left={t('notFound.page')} right={t('notFound.found')} />
      <Rule />
      <Row kind="total" left={t('receipt.total')} right="0" />
      <Rule />
    </Piece>
  );
}

function siteLabel(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

/** Место работы; перед первым — строка «Опыт работы» со стажем. */
function ExperiencePiece({
  content,
  index,
}: {
  readonly content: Content;
  readonly index: number;
}) {
  const { t, lang } = useI18n();
  const { jobs } = content;
  const job: Job | undefined = jobs[index];
  if (!job) return null;
  return (
    <Piece chunk="experience">
      {index === 0 ? (
        <>
          <Row kind="title" left={t('exp.total')} right={formatDuration(totalMonths(jobs), lang)} />
          <Rule double />
        </>
      ) : null}
      <Row
        kind="head"
        left={`${index + 1}/${jobs.length}`}
        right={formatDuration(periodMonths(job), lang, true)}
      />
      <Company>{job.company}</Company>
      <Row left={job.position} />
      <Row left={formatPeriod(job.start_date, job.end_date, t('date.now'))} />
      <Row left={job.city} right={job.website ? siteLabel(job.website) : undefined} />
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

function groupByLevel(skills: readonly Skill[]): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const skill of skills) {
    const names = groups.get(skill.level) ?? [];
    names.push(skill.name);
    groups.set(skill.level, names);
  }
  return [...groups];
}

function SkillsPiece({ skills }: { readonly skills: readonly Skill[] }) {
  const { t } = useI18n();
  return (
    <Piece chunk="skills">
      <Row kind="title" left={t('resume.skills')} right={skills.length} />
      {groupByLevel(skills).map(([level, names]) => (
        <div key={level}>
          {level ? <Row left={level} /> : null}
          <Text>{names.join(', ')}</Text>
        </div>
      ))}
      <Rule />
    </Piece>
  );
}

/** «Обо мне», в конце строки об образовании. */
function AboutPiece({ content }: { readonly content: Content }) {
  const { t } = useI18n();
  return (
    <Piece chunk="about">
      <Row kind="title" left={t('resume.about')} />
      {parseAbout(content.profile.about).map((block, index) =>
        block.kind === 'text' ? (
          <Text key={index}>{block.text}</Text>
        ) : (
          <div key={index}>
            {block.title ? (
              <Row kind="label" left={block.title} right={block.items.length} />
            ) : null}
            {block.items.map((item) => (
              <div className="item dash" key={item}>
                <span>-</span>
                <span>{item}</span>
              </div>
            ))}
          </div>
        ),
      )}
      {content.education.length ? (
        <>
          <Rule />
          {content.education.map((item) => (
            <div key={`${item.institution}-${item.year}`}>
              <Row
                left={t('resume.education')}
                right={[item.level, item.degree, item.year].filter(Boolean).join(', ')}
              />
              <Text>{[item.institution, item.city].filter(Boolean).join(', ')}</Text>
            </div>
          ))}
        </>
      ) : null}
      <Rule />
    </Piece>
  );
}

/** Кто делает шаг и подпись к нему; номера и состав шагов — из ответа API. */
const STEP: Record<StepKey, { readonly service: string; readonly label: MessageKey }> = {
  accepted: { service: 'FastAPI', label: 'pdf.step.accepted' },
  cache_check: { service: 'Redis', label: 'pdf.step.cacheMiss' },
  queued: { service: 'RabbitMQ', label: 'pdf.step.queued' },
  worker_started: { service: 'Celery', label: 'pdf.step.workerStarted' },
  data_loaded: { service: 'PostgreSQL', label: 'pdf.step.dataLoaded' },
  file_ready: { service: 'Celery', label: 'pdf.step.fileReady' },
  link_issued: { service: 'FastAPI', label: 'pdf.step.linkIssued' },
};

/** Имя файла в итоге, как в макете; скачивается файл под именем из API. */
const SHOWN_NAME = 'cv.pdf';

function PdfPiece({
  build,
  failed,
}: {
  readonly build: Build | null;
  readonly failed: { readonly busy: boolean } | null;
}) {
  const { t } = useI18n();
  const { apiUrl } = getAppConfig();
  const url = !failed && build?.state === 'done' ? build.url : null;
  return (
    <Piece chunk="pdf">
      <Row
        kind="title"
        left={t('pdf.title')}
        right={build ? t(build.cached ? 'pdf.cached' : 'pdf.fresh') : undefined}
      />
      {build?.steps.map((step, index) => (
        <Row
          key={step.key}
          left={`${index + 1} ${STEP[step.key].service}`}
          right={t(
            step.key === 'cache_check' && build.cached ? 'pdf.step.cacheHit' : STEP[step.key].label,
          )}
        />
      ))}
      <Rule />
      {url ? (
        <>
          <Row kind="total" left={t('receipt.total')} right={SHOWN_NAME} />
          <a className="tape-link" href={fileHref(apiUrl, url)} target="_blank" rel="noopener">
            {t('pdf.open')} {SHOWN_NAME}
          </a>
        </>
      ) : (
        <>
          <Row kind="total" left={t('pdf.failed')} right={failed?.busy ? undefined : 'PDF'} />
          {failed?.busy ? <Text>{t('pdf.busy')}</Text> : null}
        </>
      )}
      <Rule />
    </Piece>
  );
}

/** Абсолютный адрес: относительный путь API — от адреса сайта из настройки, без неё — от текущего. */
function absolute(href: string): string {
  const { siteUrl } = getAppConfig();
  return new URL(href, siteUrl || window.location.origin).href;
}

/** Адрес с местами переноса после «/» и перед «?», «&»: на узкой бумаге он переносится по частям. */
function Breakable({ text }: { readonly text: string }) {
  return text.split(/(?<=\/)|(?=[?&])/).map((part, index) => (
    <Fragment key={index}>
      {index ? <wbr /> : null}
      {part}
    </Fragment>
  ));
}

function JsonPiece() {
  const { t, lang } = useI18n();
  const href = absolute(resumeJsonHref(getAppConfig().apiUrl, lang));
  return (
    <Piece chunk="json">
      <Row kind="title" left={t('resume.json')} />
      <Text>
        curl <Breakable text={href} />
      </Text>
      <Rule />
      <a className="tape-link" href={href} target="_blank" rel="noopener">
        {t('json.open')}
      </a>
      <Rule />
    </Piece>
  );
}

/** «Написать»: Telegram с подписью, QR, ссылка, почта, языки. */
function ContactPiece({ content }: { readonly content: Content }) {
  const { t } = useI18n();
  const telegram = telegramOf(content);
  const email = emailOf(content);
  return (
    <Piece chunk="contact">
      <Row kind="title" left={t('contact.title')} />
      {telegram ? (
        <>
          <Row left={t('contact.telegram')} right={telegram.label ?? undefined} />
          <TelegramContact telegram={telegram} />
          <Rule />
        </>
      ) : null}
      {email ? (
        <>
          <EmailRow email={email} />
          <Rule />
        </>
      ) : null}
      {content.languages.length ? (
        <>
          {content.languages.map((language) => (
            <Row key={language.name} left={language.name} right={language.level} />
          ))}
          <Rule />
        </>
      ) : null}
    </Piece>
  );
}

/** Кусок ленты по его клавише. */
export function ChunkPiece({
  chunk,
  content,
}: {
  readonly chunk: Chunk;
  readonly content: Content;
}): ReactNode {
  switch (chunk.kind) {
    case 'experience':
      return <ExperiencePiece content={content} index={chunk.job} />;
    case 'skills':
      return <SkillsPiece skills={content.skills} />;
    case 'about':
      return <AboutPiece content={content} />;
    case 'pdf':
      return <PdfPiece build={chunk.build} failed={chunk.failed} />;
    case 'json':
      return <JsonPiece />;
    case 'contact':
      return <ContactPiece content={content} />;
  }
}
