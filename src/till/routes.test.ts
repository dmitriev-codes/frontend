import { describe, expect, it } from 'vitest';
import { displayClass } from '../design';
import { entryFor } from './routes';

describe('entryFor', () => {
  it('корень — только исходный чек', () => {
    expect(entryFor('/')).toEqual({ base: 'receipt', chunks: [], focus: null, place: 0 });
  });

  it('старые адреса печатают свои куски и ставят ленту на начало', () => {
    expect(entryFor('/experience')).toMatchObject({
      chunks: [{ kind: 'experience', job: 0 }],
      focus: 1,
      place: 1,
    });
    const resume = entryFor('/resume');
    expect(resume.chunks.map((chunk) => chunk.kind)).toEqual(['about', 'skills']);
    expect(resume.focus).toBe(resume.chunks[0]?.id);
    expect(entryFor('/contact').chunks.map((chunk) => chunk.kind)).toEqual(['contact']);
  });

  it('любой другой адрес — чек «отказ» без кусков', () => {
    expect(entryFor('/nowhere')).toEqual({ base: 'refusal', chunks: [], focus: null, place: 0 });
    expect(entryFor('/resume/pdf').base).toBe('refusal');
  });
});

describe('displayClass', () => {
  it('shrinks long board lines', () => {
    expect(displayClass('Коротко')).toBe('');
    expect(displayClass('x'.repeat(200))).not.toBe('');
  });
});
