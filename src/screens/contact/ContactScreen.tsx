import { useContent } from '../../api/content';
import type { Content } from '../../api/types';
import { useI18n } from '../../shell/i18n';
import { Kassa } from '../../shell/Kassa';
import { CutKey, Display, KeyLink, Keys, Nav, Status } from '../../shell/parts';
import { WithContent } from '../../shell/Receipt';
import { Piece, Row, Rule, Tape, Wordmark } from '../../shell/Tape';
import { contactHref, emailOf, telegramOf } from './contacts';
import { EmailRow, TelegramContact } from './parts';
import './contact.css';

function Languages({ content }: { readonly content: Content }) {
  if (content.languages.length === 0) return null;
  return (
    <>
      {content.languages.map((language) => (
        <Row key={language.name} left={language.name} right={language.level} />
      ))}
      <Rule />
    </>
  );
}

function ContactTape({ content }: { readonly content: Content }) {
  const { t } = useI18n();
  const { profile } = content;
  const telegram = telegramOf(content);
  const email = emailOf(content);
  return (
    <Tape>
      <Piece head>
        <Wordmark nickname={profile.nickname} name={profile.name} role={profile.position} small />
        <Rule />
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
        <Languages content={content} />
      </Piece>
    </Tape>
  );
}

/** «Написать»: Telegram первым, почта, языки. Созвон — следующий этап, клавиша не активна. */
export function ContactScreen() {
  const { t } = useI18n();
  const { state } = useContent();
  const content = state.status === 'ready' ? state.published.content : null;
  const telegram = content ? telegramOf(content) : undefined;
  const email = content ? emailOf(content) : undefined;

  return (
    <Kassa
      className="screen-contact"
      title={t('contact.title')}
      display={
        telegram ? (
          <div className="screen-word">
            <Display text={telegram.value} source={telegram.label ?? undefined} />
          </div>
        ) : null
      }
      status={
        <Status
          left={t('contact.title')}
          right={
            content ? (
              <span>{content.languages.map((language) => language.name).join(', ')}</span>
            ) : undefined
          }
        />
      }
      footer={
        <>
          <Keys>
            {telegram ? (
              <a className="key key-wide" href={contactHref(telegram)} rel="me noopener">
                <span>{t('contact.telegram')}</span>
                <small>{telegram.value}</small>
              </a>
            ) : null}
            {email ? (
              <a className="key" href={contactHref(email)}>
                {t('contact.email')}
              </a>
            ) : null}
            <button type="button" className="key" disabled>
              {t('contact.call')}
            </button>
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
      tape={<WithContent>{(published) => <ContactTape content={published.content} />}</WithContent>}
    />
  );
}
