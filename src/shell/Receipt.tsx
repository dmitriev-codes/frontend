import { useState, type ReactNode } from 'react';
import { useContent } from '../api/content';
import type { Published } from '../api/types';
import { formatDay, formatTime } from './dates';
import { useI18n } from './i18n';
import { Piece, Row, Rule, Tape, Text, Wordmark } from './Tape';

/** «Кассовый чек | приход» и дата со временем печати. */
export function ReceiptTitle({ kind = 'sale' }: { readonly kind?: 'sale' | 'refusal' }) {
  const { t } = useI18n();
  const [printedAt] = useState(() => new Date());
  return (
    <>
      <Row
        left={t('receipt.title')}
        right={t(kind === 'sale' ? 'receipt.sale' : 'receipt.refusal')}
      />
      <Row left={formatDay(printedAt)} right={formatTime(printedAt)} />
    </>
  );
}

/** Шапка чека из профиля: знак, имя, должность и строка «Кассовый чек». */
export function ReceiptHead({
  published,
  small,
  kind,
}: {
  readonly published: Published;
  readonly small?: boolean;
  readonly kind?: 'sale' | 'refusal';
}) {
  const { profile } = published.content;
  return (
    <>
      <Wordmark
        nickname={profile.nickname}
        name={profile.name}
        role={profile.position}
        small={small}
      />
      <Rule />
      <ReceiptTitle kind={kind} />
      <Rule />
    </>
  );
}

/**
 * Чек, который ждёт данных: пока грузится — «печать», без публикации — пустой чек,
 * при ошибке — чек с отказом и клавишей «Повторить». Когда данные есть — children(published).
 */
export function WithContent({
  children,
}: {
  readonly children: (published: Published) => ReactNode;
}) {
  const { t } = useI18n();
  const { state, retry } = useContent();

  if (state.status === 'ready') return <>{children(state.published)}</>;

  if (state.status === 'loading') {
    return (
      <Tape>
        <Piece step>
          <div role="status">
            <Row kind="head" left={t('receipt.printing')} />
          </div>
        </Piece>
      </Tape>
    );
  }

  const failed = state.status === 'error';
  const code =
    failed && 'status' in state.error && typeof state.error.status === 'number'
      ? state.error.status
      : null;

  return (
    <Tape>
      <Piece head>
        <div role="alert">
          <ReceiptTitle kind={failed ? 'refusal' : 'sale'} />
          <Rule />
          <Row
            kind="title"
            left={t(failed ? 'receipt.error' : 'receipt.empty')}
            right={code ?? undefined}
          />
          {failed ? null : <Text>{t('receipt.emptyText')}</Text>}
          <Rule />
          <Row kind="total" left={t('receipt.total')} right="0" />
          <Rule />
          <button type="button" className="tape-link tape-button" onClick={retry}>
            {t('receipt.retry')}
          </button>
        </div>
      </Piece>
    </Tape>
  );
}
