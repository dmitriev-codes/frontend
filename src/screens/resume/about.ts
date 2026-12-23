export type AboutBlock =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'list'; readonly title: string | null; readonly items: readonly string[] };

const ITEM = /^\s*-\s+/;

/**
 * «Обо мне» приходит одной строкой: абзацы через пустую строку, список — строки с «- ».
 * Слова не меняются; у заголовка списка убирается только завершающее двоеточие,
 * потому что на чеке он стоит строкой-заголовком со счётчиком, как в макете.
 */
export function parseAbout(about: string): AboutBlock[] {
  return about
    .split(/\n\s*\n/)
    .map((chunk) => chunk.split('\n').filter((line) => line.trim() !== ''))
    .filter((lines) => lines.length > 0)
    .map((lines): AboutBlock => {
      const items = lines.filter((line) => ITEM.test(line));
      if (items.length === 0) return { kind: 'text', text: lines.join('\n') };
      const head = lines
        .filter((line) => !ITEM.test(line))
        .join(' ')
        .trim();
      return {
        kind: 'list',
        title: head === '' ? null : head.replace(/:$/, ''),
        items: items.map((line) => line.replace(ITEM, '')),
      };
    });
}
