import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useContent } from '../../api/content';
import { fileHref, resumeJsonHref, type Build, type StepKey } from '../../api/pdf';
import type { Content, Skill } from '../../api/types';
import { formatDuration, formatLongDate, totalMonths } from '../../shell/dates';
import { useI18n, type MessageKey } from '../../shell/i18n';
import { Kassa } from '../../shell/Kassa';
import { useKassa } from '../../shell/kassaContext';
import { CutKey, Display, Key, KeyLink, Keys, Nav, Status } from '../../shell/parts';
import { WithContent } from '../../shell/Receipt';
import { Piece, Row, Rule, Tape, Text, Wordmark } from '../../shell/Tape';
import { contactHref, emailOf, telegramOf } from '../contact/contacts';
import { getAppConfig } from '../../config';
import { parseAbout } from './about';
import { usePdfBuild, type PdfState } from './usePdfBuild';
import './resume.css';

/** Кусок, который печатается по клавише. */
type Part = 'skills' | 'about' | 'pdf';

const PART_ID: Record<Part, string> = {
  skills: 'resume-skills',
  about: 'resume-about',
  pdf: 'resume-pdf',
};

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

/** Имя файла на табло и в итоге, как в макете; скачивается файл под именем из API. */
const SHOWN_NAME = 'resume.pdf';

/** Шагов всего: из кэша три, сборка заново семь. */
function totalSteps(build: Build): number {
  return build.cached ? 3 : Object.keys(STEP).length;
}

function stepLabel(build: Build, key: StepKey): MessageKey {
  return key === 'cache_check' && build.cached ? 'pdf.step.cacheHit' : STEP[key].label;
}

/** Сборка на чеке: новая, а пока на неё нет ответа — прошлая. */
function shownBuild(pdf: PdfState): Build | null {
  if (pdf.kind === 'idle') return null;
  return pdf.build ?? (pdf.kind === 'build' ? (pdf.previous ?? null) : null);
}

function PdfPiece({ pdf, apiUrl }: { readonly pdf: PdfState; readonly apiUrl: string }) {
  const { t } = useI18n();
  const build = shownBuild(pdf);
  const done = build?.state === 'done' && build.url;
  const count = build?.steps.length ?? 0;
  // пока сборка идёт, место под оставшиеся шаги и итог занято: чек не растёт рывками в потоке
  const reserve =
    build &&
    !build.cached &&
    build.state !== 'done' &&
    build.state !== 'failed' &&
    pdf.kind === 'build'
      ? Math.max(0, totalSteps(build) - count)
      : 0;

  useEffect(() => {
    document.getElementById(PART_ID.pdf)?.lastElementChild?.scrollIntoView?.({ block: 'nearest' });
  }, [count, pdf.kind]);

  return (
    <div id={PART_ID.pdf}>
      <Piece>
        <Row
          kind="title"
          left={t('pdf.title')}
          right={build ? t(build.cached ? 'pdf.cached' : 'pdf.fresh') : undefined}
        />
      </Piece>
      {build?.steps.map((step, index) => (
        <Piece step key={step.key}>
          <Row
            left={`${index + 1} ${STEP[step.key].service}`}
            right={t(stepLabel(build, step.key))}
          />
        </Piece>
      ))}
      {done ? (
        <Piece step>
          <Rule />
          <Row kind="total" left={t('receipt.total')} right={SHOWN_NAME} />
          <a
            className="tape-link"
            href={fileHref(apiUrl, build.url ?? '')}
            target="_blank"
            rel="noopener"
          >
            {t('pdf.openPdf')}
          </a>
          <Rule />
        </Piece>
      ) : null}
      {reserve ? (
        <div className="pdf-reserve" aria-hidden="true">
          {Array.from({ length: reserve }, (_, index) => (
            <Row key={index} left={'\u00a0'} />
          ))}
          <Rule />
          <Row kind="total" left={'\u00a0'} />
          <span className="tape-link">{'\u00a0'}</span>
          <Rule />
        </div>
      ) : null}
      {pdf.kind === 'failed' ? (
        <Piece step>
          <Rule />
          <Row kind="total" left={t('pdf.failed')} right={pdf.busy ? undefined : 'PDF'} />
          {pdf.busy ? <Text>{t('pdf.busy')}</Text> : null}
          <Rule />
        </Piece>
      ) : null}
    </div>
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
    <Piece id={PART_ID.skills}>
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

function AboutPiece({ about }: { readonly about: string }) {
  const { t } = useI18n();
  return (
    <Piece id={PART_ID.about}>
      <Row kind="title" left={t('resume.about')} />
      {parseAbout(about).map((block, index) =>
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
      <Rule />
    </Piece>
  );
}

function ResumeTape({
  content,
  parts,
  pdf,
}: {
  readonly content: Content;
  readonly parts: readonly Part[];
  readonly pdf: ReactNode;
}) {
  const { t, lang } = useI18n();
  const { profile, education, languages, jobs } = content;
  const telegram = telegramOf(content);
  const email = emailOf(content);

  return (
    <Tape>
      <Piece head>
        <Wordmark nickname={profile.nickname} name={profile.name} role={profile.position} small />
        <Rule />
        <Row kind="title" left={t('resume.title')} right="PDF" />
        <Row left={t('resume.updated')} right={formatLongDate(profile.resume_updated_at, lang)} />
        <Rule />
        {telegram ? (
          <Row
            left={t('contact.telegram')}
            right={<a href={contactHref(telegram)}>{telegram.value}</a>}
          />
        ) : null}
        {email ? (
          <Row left={t('contact.email')} right={<a href={contactHref(email)}>{email.value}</a>} />
        ) : null}
        <Rule />
        <Row left={t('exp.total')} right={formatDuration(totalMonths(jobs), lang)} />
        {education.map((item) => (
          <div key={`${item.institution}-${item.year}`}>
            <Row
              left={t('resume.education')}
              right={[item.level, item.degree, item.year].filter(Boolean).join(', ')}
            />
            <Text>{[item.institution, item.city].filter(Boolean).join(', ')}</Text>
          </div>
        ))}
        <Rule />
        {languages.length ? (
          <>
            {languages.map((language) => (
              <Row key={language.name} left={language.name} right={language.level} />
            ))}
            <Rule />
          </>
        ) : null}
      </Piece>
      {parts.map((part) =>
        part === 'skills' ? (
          <SkillsPiece key={part} skills={content.skills} />
        ) : part === 'about' ? (
          <AboutPiece key={part} about={profile.about} />
        ) : (
          <div key={part}>{pdf}</div>
        ),
      )}
    </Tape>
  );
}

/** «Оторвать» печатает чек заново: напечатанные по клавишам куски тоже уходят. */
function ResetOnTear({ onTear }: { readonly onTear: () => void }) {
  const { tears } = useKassa();
  const first = useRef(tears);
  useEffect(() => {
    if (tears !== first.current) onTear();
  }, [tears, onTear]);
  return null;
}

/**
 * «Резюме»: шапка резюме на чеке, «Навыки» и «Обо мне» допечатывают куски.
 * «Собрать PDF» ставит сборку и печатает её настоящие шаги, «JSON» открывает резюме в API.
 */
export function ResumeScreen() {
  const { t, lang } = useI18n();
  const { state } = useContent();
  const profile = state.status === 'ready' ? state.published.content.profile : null;
  const [parts, setParts] = useState<readonly Part[]>([]);
  const { apiUrl } = getAppConfig();
  const { state: pdf, start, reset: resetPdf } = usePdfBuild(apiUrl, lang);
  const building = pdf.kind === 'build' && pdf.build?.state !== 'done';
  const reset = useCallback(() => {
    setParts([]);
    resetPdf();
  }, [resetPdf]);

  const build = pdf.kind === 'idle' ? null : pdf.build;
  const readyFile = build?.state === 'done' && build.url ? build : null;
  const display =
    pdf.kind === 'failed' ? (
      <Display text={t('pdf.failed')} source={pdf.busy ? t('pdf.busy') : '\u00a0'} live />
    ) : readyFile ? (
      <Display
        text={t('pdf.ready')}
        source={
          <a
            className="display-link"
            href={fileHref(apiUrl, readyFile.url ?? '')}
            target="_blank"
            rel="noopener"
          >
            {`${t('pdf.open')} ${SHOWN_NAME}`}
          </a>
        }
        live
      />
    ) : pdf.kind === 'build' ? (
      <Display
        text={t('pdf.title')}
        source={
          build
            ? `${t('pdf.step')} ${build.steps.length} ${t('pdf.of')} ${totalSteps(build)}`
            : '\u00a0'
        }
        live
      />
    ) : (
      <Display
        text="resume.pdf"
        source={
          profile
            ? `${t('resume.updatedLong')} ${formatLongDate(profile.resume_updated_at, lang)}`
            : '\u00a0'
        }
      />
    );

  const press = (part: Part) => {
    if (!parts.includes(part)) setParts([...parts, part]);
    window.requestAnimationFrame(() =>
      document.getElementById(PART_ID[part])?.scrollIntoView({ block: 'nearest' }),
    );
  };

  return (
    <Kassa
      className="screen-resume"
      title={t('resume.title')}
      display={<div className="screen-word">{display}</div>}
      status={<Status left={t('resume.title')} right={<span>{t('resume.format')}</span>} />}
      footer={
        <>
          <ResetOnTear onTear={reset} />
          <Keys wait={building}>
            <Key
              disabled={building}
              onClick={() => {
                press('pdf');
                start();
              }}
            >
              {t('resume.pdf')}
            </Key>
            <Key on={parts.includes('skills')} onClick={() => press('skills')}>
              {t('resume.skills')}
            </Key>
            <Key on={parts.includes('about')} onClick={() => press('about')}>
              {t('resume.about')}
            </Key>
            <a className="key" href={resumeJsonHref(apiUrl, lang)} target="_blank" rel="noopener">
              {t('resume.json')}
            </a>
            <KeyLink to="/experience">{t('resume.experience')}</KeyLink>
            <span className="key-wide-only">
              <CutKey />
            </span>
            <span className="key-narrow-only">
              <KeyLink to="/">{t('section.home')}</KeyLink>
            </span>
          </Keys>
          <div className="nav-wide-only">
            <Nav />
          </div>
        </>
      }
      tape={
        <WithContent>
          {(published) => (
            <ResumeTape
              content={published.content}
              parts={parts}
              pdf={<PdfPiece key={shownBuild(pdf)?.job_id} pdf={pdf} apiUrl={apiUrl} />}
            />
          )}
        </WithContent>
      }
    />
  );
}
