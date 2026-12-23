import { useCallback, useEffect, useRef, useState } from 'react';
import { useContent } from '../../api/content';
import type { Content, Skill } from '../../api/types';
import { formatDuration, formatLongDate, totalMonths } from '../../shell/dates';
import { useI18n } from '../../shell/i18n';
import { Kassa } from '../../shell/Kassa';
import { useKassa } from '../../shell/kassaContext';
import { CutKey, Display, Key, KeyLink, Keys, Nav, Status } from '../../shell/parts';
import { WithContent } from '../../shell/Receipt';
import { Piece, Row, Rule, Tape, Text, Wordmark } from '../../shell/Tape';
import { contactHref, emailOf, telegramOf } from '../contact/contacts';
import { parseAbout } from './about';
import './resume.css';

/** Кусок, который печатается по клавише. */
type Part = 'skills' | 'about';

const PART_ID: Record<Part, string> = { skills: 'resume-skills', about: 'resume-about' };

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
}: {
  readonly content: Content;
  readonly parts: readonly Part[];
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
        ) : (
          <AboutPiece key={part} about={profile.about} />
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
 * «Собрать PDF» и «JSON» — этап 5, пока клавиши не активны.
 */
export function ResumeScreen() {
  const { t, lang } = useI18n();
  const { state } = useContent();
  const profile = state.status === 'ready' ? state.published.content.profile : null;
  const [parts, setParts] = useState<readonly Part[]>([]);
  const reset = useCallback(() => setParts([]), []);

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
      display={
        <div className="screen-word">
          <Display
            text="resume.pdf"
            source={
              profile
                ? `${t('resume.updatedLong')} ${formatLongDate(profile.resume_updated_at, lang)}`
                : undefined
            }
          />
        </div>
      }
      status={<Status left={t('resume.title')} right={<span>{t('resume.format')}</span>} />}
      footer={
        <>
          <ResetOnTear onTear={reset} />
          <Keys>
            <button type="button" className="key" disabled>
              {t('resume.pdf')}
            </button>
            <Key on={parts.includes('skills')} onClick={() => press('skills')}>
              {t('resume.skills')}
            </Key>
            <Key on={parts.includes('about')} onClick={() => press('about')}>
              {t('resume.about')}
            </Key>
            <button type="button" className="key" disabled>
              {t('resume.json')}
            </button>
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
          {(published) => <ResumeTape content={published.content} parts={parts} />}
        </WithContent>
      }
    />
  );
}
