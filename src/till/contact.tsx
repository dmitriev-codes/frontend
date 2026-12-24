import { toString as qrSvg } from 'qrcode';
import { useEffect, useState } from 'react';
import type { Contact } from '../api/types';
import { useI18n } from '../shell/i18n';
import { Row } from '../shell/Tape';
import { contactHref } from './contacts';

/** QR-код ссылки, рисуется на месте из адреса контакта, без картинки в сборке. */
export function Qr({ url, alt }: { readonly url: string; readonly alt: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    qrSvg(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }).then(
      (svg) => alive && setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`),
      () => alive && setSrc(null),
    );
    return () => {
      alive = false;
    };
  }, [url]);

  return src ? (
    <img src={src} alt={alt} />
  ) : (
    <span className="qr-blank" role="img" aria-label={alt} />
  );
}

/** QR и ссылка на Telegram крупно. */
export function TelegramContact({ telegram }: { readonly telegram: Contact }) {
  const { t } = useI18n();
  const href = contactHref(telegram);
  return (
    <div className="contact">
      <Qr url={href} alt={`${t('contact.qr')} ${href.replace(/^https?:\/\//, '')}`} />
      <a href={href} target="_blank" rel="me noopener">
        {telegram.value}
      </a>
    </div>
  );
}

/** «Почта | адрес». */
export function EmailRow({ email }: { readonly email: Contact }) {
  const { t } = useI18n();
  return <Row left={t('contact.email')} right={<a href={contactHref(email)}>{email.value}</a>} />;
}
