import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { useRouter } from './routerContext';

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { readonly to: string };

/** Ссылка внутри сайта: без перезагрузки, но с настоящим href (новая вкладка, копирование адреса). */
export function AppLink({ to, onClick, ...rest }: Props) {
  const { navigate } = useRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(to);
  };

  return <a href={to} onClick={handleClick} {...rest} />;
}
