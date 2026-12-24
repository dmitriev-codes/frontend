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
  /** Номер листа: растёт с каждым отрывом, новый лист монтируется заново. */
  readonly sheet: number;
  /** Чек оторван, исходный ещё не выпущен: у щели только зубчатый край, очередь ждёт. */
  readonly torn: boolean;
}

export type PrinterAction =
  | { readonly type: 'add'; readonly chunk: Chunk }
  | { readonly type: 'print' }
  | { readonly type: 'done' }
  | { readonly type: 'tear' }
  | { readonly type: 'refeed' };

export function printerReducer(state: PrinterState, action: PrinterAction): PrinterState {
  switch (action.type) {
    case 'add':
      return { ...state, queue: [...state.queue, action.chunk] };
    case 'print': {
      const [head, ...rest] = state.queue;
      if (state.busy || state.torn || !head) return state;
      return { ...state, printed: [...state.printed, head], queue: rest, busy: true };
    }
    case 'done':
      return state.busy ? { ...state, busy: false } : state;
    case 'tear':
      return { printed: [], queue: [], busy: false, sheet: state.sheet + 1, torn: true };
    case 'refeed':
      return state.torn ? { ...state, torn: false } : state;
  }
}

/**
 * Один принтер: готовые куски выходят по одному, следующий ждёт, пока выйдет из щели
 * предыдущий (done — подача закончилась). Нажатие во время печати встаёт в очередь.
 * tear отрывает лист, refeed выпускает исходный чек на новом листе; между ними очередь ждёт.
 */
export function usePrinter(initial: readonly Chunk[]) {
  const [state, dispatch] = useReducer(printerReducer, {
    printed: initial,
    queue: [],
    busy: false,
    sheet: 0,
    torn: false,
  });

  useEffect(() => {
    if (!state.busy && !state.torn && state.queue.length) dispatch({ type: 'print' });
  }, [state.busy, state.torn, state.queue.length]);

  const add = useCallback((chunk: Chunk) => dispatch({ type: 'add', chunk }), []);
  const done = useCallback(() => dispatch({ type: 'done' }), []);
  const tear = useCallback(() => dispatch({ type: 'tear' }), []);
  const refeed = useCallback(() => dispatch({ type: 'refeed' }), []);

  return { printed: state.printed, sheet: state.sheet, torn: state.torn, add, done, tear, refeed };
}
