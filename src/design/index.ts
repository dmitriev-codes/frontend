import '../../design/fonts/fonts.css';
import '../../design/tokens/tokens.css';
import '../../design/styleguide/kassa.css';
import tokensJson from '../../design/tokens/tokens.json';

export type DisplayClass = '' | 'l' | 'm' | 's';

interface DisplayStep {
  readonly upTo: number | null;
  readonly class: string;
}

export interface Tokens {
  readonly fields: readonly { readonly name: string }[];
  readonly display: Readonly<Record<'home' | 'experience', readonly DisplayStep[]>>;
  readonly timing: Readonly<
    Record<
      | 'rotate'
      | 'pdfStep'
      | 'feedTick'
      | 'feedFastest'
      | 'feedPause'
      | 'feedSettle'
      | 'feedPull'
      | 'feedPullTick'
      | 'feedRefeed'
      | 'feedHandWindow'
      | 'feedScrollSettle'
      | 'tearPull'
      | 'tearRip'
      | 'tearFall'
      | 'tearScrap'
      | 'tearFrame',
      number
    >
  >;
}

export const tokens: Tokens = tokensJson;

export type DisplayScreen = keyof Tokens['display'];

/** Класс кегля строки табло по её длине (tokens.json → display). */
export function displayClass(text: string, screen: DisplayScreen = 'home'): DisplayClass {
  const step = tokens.display[screen].find((item) => item.upTo === null || text.length <= item.upTo);
  return (step?.class ?? 's') as DisplayClass;
}
