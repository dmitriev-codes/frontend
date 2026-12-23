import type { ComponentType } from 'react';

/**
 * Экран раздела. Каждый экран лежит в src/screens/<имя>/index.ts и экспортирует
 * `export const screen: Screen = { path: '/experience', component: Experience }`.
 * Регистрировать его нигде не надо: каркас находит папки сам (import.meta.glob).
 * path '*' — экран для несуществующего адреса.
 */
export interface Screen {
  readonly path: string;
  readonly component: ComponentType;
}

type Modules = Record<string, { readonly screen?: Screen }>;

export function collectScreens(modules: Modules): readonly Screen[] {
  return Object.values(modules)
    .map((module) => module.screen)
    .filter((screen): screen is Screen => screen !== undefined);
}

export function resolveScreen(screens: readonly Screen[], path: string): Screen | undefined {
  return (
    screens.find((screen) => screen.path === path) ?? screens.find((screen) => screen.path === '*')
  );
}
