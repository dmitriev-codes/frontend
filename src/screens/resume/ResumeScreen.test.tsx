import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeContent, renderScreen } from '../contact/testing';
import { ResumeScreen } from './ResumeScreen';

const tape = () => screen.getByRole('region', { name: 'Чек' });

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('ResumeScreen', () => {
  it('печатает шапку резюме: контакты, опыт, образование, языки', () => {
    renderScreen(<ResumeScreen />, makeContent());
    expect(within(tape()).getByText('@dmitriev_work')).toHaveAttribute(
      'href',
      'https://t.me/dmitriev_work',
    );
    expect(within(tape()).getByText('work.danil.dmitriev@gmail.com')).toHaveAttribute(
      'href',
      'mailto:work.danil.dmitriev@gmail.com',
    );
    expect(
      within(tape()).getByText('Казанский федеральный университет, Казань'),
    ).toBeInTheDocument();
    expect(within(tape()).getByText('B1 — Средний')).toBeInTheDocument();
    expect(within(tape()).queryByText('Навыки')).toBeNull();
  });

  it('«Навыки» и «Обо мне» допечатывают куски, повторное нажатие не дублирует', () => {
    renderScreen(<ResumeScreen />, makeContent());
    const skills = screen.getByRole('button', { name: 'Навыки' });
    fireEvent.click(skills);
    fireEvent.click(skills);
    expect(skills).toHaveAttribute('aria-pressed', 'true');
    expect(within(tape()).getAllByText('Python, Redis')).toHaveLength(1);
    expect(within(tape()).getByText('Kafka')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Обо мне' }));
    expect(within(tape()).getByText('Абзац о себе.')).toBeInTheDocument();
    expect(within(tape()).getByText('второе')).toBeInTheDocument();
  });

  it('PDF и JSON до этапа 5 не активны', () => {
    renderScreen(<ResumeScreen />, makeContent());
    expect(screen.getByRole('button', { name: 'Собрать PDF' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'JSON' })).toBeDisabled();
  });

  it('подписи на английском, содержимое как пришло из API', () => {
    renderScreen(<ResumeScreen />, makeContent(), 'en');
    fireEvent.click(screen.getByRole('button', { name: 'About me' }));
    expect(screen.getByRole('button', { name: 'Build PDF' })).toBeDisabled();
    expect(screen.getByText('Абзац о себе.')).toBeInTheDocument();
  });
});
