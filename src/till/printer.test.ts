import { describe, expect, it } from 'vitest';
import { printerReducer, type PrinterState } from './printer';

const idle: PrinterState = { printed: [], queue: [], busy: false, sheet: 0, torn: false };

describe('printerReducer', () => {
  it('печатает по одному: следующий ждёт, пока допечатается предыдущий', () => {
    let state = printerReducer(idle, { type: 'add', chunk: { id: 1, kind: 'skills' } });
    state = printerReducer(state, { type: 'add', chunk: { id: 2, kind: 'about' } });
    state = printerReducer(state, { type: 'print' });
    expect(state.printed.map((chunk) => chunk.id)).toEqual([1]);
    expect(printerReducer(state, { type: 'print' })).toBe(state);
    state = printerReducer(printerReducer(state, { type: 'done' }), { type: 'print' });
    expect(state.printed.map((chunk) => chunk.id)).toEqual([1, 2]);
    expect(state.queue).toEqual([]);
  });

  it('«Оторвать чек» сбрасывает ленту и очередь', () => {
    const state: PrinterState = {
      printed: [{ id: 1, kind: 'json' }],
      queue: [{ id: 2, kind: 'contact' }],
      busy: true,
      sheet: 0,
      torn: false,
    };
    expect(printerReducer(state, { type: 'tear' })).toEqual({ ...idle, sheet: 1, torn: true });
  });

  it('после отрыва очередь ждёт, пока не выйдет исходный чек', () => {
    let state = printerReducer(idle, { type: 'tear' });
    state = printerReducer(state, { type: 'add', chunk: { id: 3, kind: 'skills' } });
    expect(printerReducer(state, { type: 'print' })).toBe(state);
    state = printerReducer(printerReducer(state, { type: 'refeed' }), { type: 'print' });
    expect(state.printed.map((chunk) => chunk.id)).toEqual([3]);
  });
});
