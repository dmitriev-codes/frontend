import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { makeContent, makeJob, renderScreen } from '../contact/testing';
import { ExperienceScreen } from './ExperienceScreen';

const placeKeys = () => within(screen.getByRole('group', { name: 'Опыт' })).getAllByRole('button');
const tape = () => screen.getByRole('region', { name: 'Чек' });

afterEach(() => window.history.replaceState(null, '', '/'));

describe('ExperienceScreen', () => {
  it('на чеке одно место — первое, с контактами внизу', () => {
    renderScreen(<ExperienceScreen />, makeContent());
    expect(within(tape()).getByRole('heading', { name: 'Компания 1' })).toBeInTheDocument();
    expect(within(tape()).queryByRole('heading', { name: 'Компания 2' })).toBeNull();
    expect(within(tape()).getByText('Проект 1')).toBeInTheDocument();
    expect(within(tape()).getByText('Обязанности и достижения')).toBeInTheDocument();
    expect(within(tape()).getByText('@dmitriev_work')).toBeInTheDocument();
    expect(within(tape()).getByText('Резюме целиком')).toHaveAttribute('href', '/resume');
    expect(placeKeys()[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Строка табло первого места')).toBeInTheDocument();
  });

  it('клавиша места печатает новый чек с этим местом и меняет табло и адрес', () => {
    renderScreen(<ExperienceScreen />, makeContent());
    const before = tape().querySelector('.tape');
    fireEvent.click(placeKeys()[1]!);
    expect(within(tape()).getByRole('heading', { name: 'Компания 2' })).toBeInTheDocument();
    expect(within(tape()).queryByRole('heading', { name: 'Компания 1' })).toBeNull();
    expect(tape().querySelector('.tape')).not.toBe(before);
    expect(within(tape()).getByText('@dmitriev_work')).toBeInTheDocument();
    expect(placeKeys()[1]).toHaveAttribute('aria-pressed', 'true');
    expect(placeKeys()[0]).toHaveAttribute('aria-pressed', 'false');
    // для второго места строки в админке нет: на табло название места и годы
    expect(document.querySelector('.display-line')).toHaveTextContent('К2');
    expect(window.location.search).toBe('?job=2');
  });

  it('прямая ссылка ?job= открывает это место', () => {
    window.history.replaceState(null, '', '/experience?job=3');
    renderScreen(<ExperienceScreen />, makeContent());
    expect(within(tape()).getByRole('heading', { name: 'Компания 3' })).toBeInTheDocument();
    expect(placeKeys()[2]).toHaveAttribute('aria-pressed', 'true');
  });

  it('до четырёх мест клавиши столбиком, с пятого в две колонки', () => {
    const { container, unmount } = renderScreen(<ExperienceScreen />, makeContent());
    expect(placeKeys()).toHaveLength(4);
    expect(container.querySelector('.places.list')).not.toBeNull();
    unmount();
    const jobs = [1, 2, 3, 4, 5].map((id) => makeJob(id));
    const second = renderScreen(<ExperienceScreen />, makeContent({ jobs }));
    expect(placeKeys()[4]).toHaveTextContent('К5');
    expect(second.container.querySelector('.places.columns')).not.toBeNull();
  });

  it('девятое место — на следующей странице клавиш через «Дальше» и «Назад»', () => {
    const jobs = Array.from({ length: 9 }, (_, index) => makeJob(index + 1));
    renderScreen(<ExperienceScreen />, makeContent({ jobs }));
    expect(placeKeys()).toHaveLength(8);
    expect(screen.queryByRole('button', { name: 'Назад' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Дальше' }));
    expect(placeKeys()).toHaveLength(1);
    fireEvent.click(placeKeys()[0]!);
    expect(within(tape()).getByRole('heading', { name: 'Компания 9' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Назад' }));
    expect(placeKeys()).toHaveLength(8);
  });

  it('подписи на английском, содержимое как пришло из API', () => {
    renderScreen(<ExperienceScreen />, makeContent(), 'en');
    expect(screen.getByText('Responsibilities and achievements')).toBeInTheDocument();
    expect(screen.getByText('Full resume')).toBeInTheDocument();
    expect(screen.getByText('Проект 1')).toBeInTheDocument();
  });

  it('пока данных нет, чек печатается, а не пустой экран', () => {
    renderScreen(<ExperienceScreen />, null);
    expect(screen.getByRole('status')).toHaveTextContent('Печать…');
  });
});
