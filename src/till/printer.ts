import { useCallback, useEffect, useReducer } from 'react';
import type { Build } from '../api/pdf';

/** Кусок ленты: что напечатала одна клавиша. job — номер места работы в списке. */
export type Chunk =
  | { readonly id: number; readonly kind: 'experience'; readonly job: number }
  | { readonly id: number; readonly kind: 'skills' | 'about' | 'json' | 'contact' }
  | {
      readonly id: number;
      readonly kind: 'pdf';
      readonly build: Build | null;
      /** Сборка не удалась; busy — сервер ответил «слишком часто». */
      readonly failed: { readonly busy: boolean } | null;
    };

/** Кусок до того, как ему дали номер. */
export type NewChunk = Chunk extends infer C ? (C extends Chunk ? Omit<C, 'id'> : never) : never;

export interface PrinterState {
  /** Напечатанное, в порядке нажатий; исходный чек сюда не входит. */
  readonly printed: readonly Chunk[];
  /** Готовые куски, которые ждут принтера. */
  readonly queue: readonly Chunk[];
  /** Принтер печатает кусок: следующий ждёт. */
  readonly busy: boolean;
}

export type PrinterAction =
  | { readonly type: 'add'; readonly chunk: Chunk }
  | { readonly type: 'print' }
  | { readonly type: 'done' }
  | { readonly type: 'tear' };

export function printerReducer(state: PrinterState, action: PrinterAction): PrinterState {
  switch (action.type) {
    case 'add':
      return { ...state, queue: [...state.queue, action.chunk] };
    case 'print': {
      const [head, ...rest] = state.queue;
      if (state.busy || !head) return state;
      return { printed: [...state.printed, head], queue: rest, busy: true };
    }
    case 'done':
      return { ...state, busy: false };
    case 'tear':
      return { printed: [], queue: [], busy: false };
  }
}

/**
 * Один принтер: готовые куски выходят по одному, следующий ждёт, пока допечатается
 * предыдущий (printMs — время печати куска). Нажатие во время печати встаёт в очередь.
 */
export function usePrinter(initial: readonly Chunk[], printMs: number) {
  const [state, dispatch] = useReducer(printerReducer, {
    printed: initial,
    queue: [],
    busy: false,
  });

  useEffect(() => {
    if (!state.busy) return;
    const timer = window.setTimeout(() => dispatch({ type: 'done' }), printMs);
    return () => window.clearTimeout(timer);
  }, [state.busy, printMs]);

  useEffect(() => {
    if (!state.busy && state.queue.length) dispatch({ type: 'print' });
  }, [state.busy, state.queue.length]);

  const add = useCallback((chunk: Chunk) => dispatch({ type: 'add', chunk }), []);
  const tear = useCallback(() => dispatch({ type: 'tear' }), []);

  return { printed: state.printed, add, tear };
}
