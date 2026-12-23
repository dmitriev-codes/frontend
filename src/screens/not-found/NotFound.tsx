import { AppLink } from '../../shell/AppLink';
import { useI18n } from '../../shell/i18n';
import { Kassa } from '../../shell/Kassa';
import { Display, SectionKeys, Status } from '../../shell/parts';
import { ReceiptHead, WithContent } from '../../shell/Receipt';
import { useRouter } from '../../shell/routerContext';
import { Piece, Row, Rule, Tape } from '../../shell/Tape';

/** 404 «отказ»: чек на несуществующий адрес. */
export function NotFound() {
  const { t } = useI18n();
  const { path } = useRouter();
  const request = `GET ${path}`;

  return (
    <Kassa
      field="green"
      display={
        <>
          <p className="not-found-code" aria-hidden="true">
            404
          </p>
          <Display text={t('notFound.title')} />
          <Status
            left={t('receipt.refusal')}
            right={<span className="status-request">{request}</span>}
          />
        </>
      }
      controls={<SectionKeys />}
      tape={
        <WithContent>
          {(published) => (
            <Tape>
              <Piece head>
                <ReceiptHead published={published} small kind="refusal" />
                <Row kind="label" left={<span className="request">{request}</span>} right="404" />
                <Row left={t('notFound.page')} right={t('notFound.found')} />
                <Rule />
                <Row kind="total" left={t('receipt.total')} right="0" />
                <Rule />
                <AppLink className="tape-link" to="/">
                  {t('notFound.home')}
                </AppLink>
                <Rule />
              </Piece>
            </Tape>
          )}
        </WithContent>
      }
    />
  );
}
