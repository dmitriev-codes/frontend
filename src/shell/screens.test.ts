import { describe, expect, it } from 'vitest';
import { displayClass } from '../design';
import { collectScreens, resolveScreen } from './screens';

const Page = () => null;

describe('screens', () => {
  const screens = collectScreens({
    'home/index.ts': { screen: { path: '/', component: Page } },
    'helpers/index.ts': {},
    'not-found/index.ts': { screen: { path: '*', component: Page } },
  });

  it('collects modules that export a screen', () => {
    expect(screens.map((screen) => screen.path)).toEqual(['/', '*']);
  });

  it('falls back to the not found screen', () => {
    expect(resolveScreen(screens, '/')?.path).toBe('/');
    expect(resolveScreen(screens, '/nowhere')?.path).toBe('*');
    expect(resolveScreen([], '/nowhere')).toBeUndefined();
  });
});

describe('displayClass', () => {
  it('shrinks long board lines', () => {
    expect(displayClass('Коротко')).toBe('');
    expect(displayClass('x'.repeat(200))).not.toBe('');
  });
});
