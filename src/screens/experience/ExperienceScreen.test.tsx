import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeContent, makeJob, renderScreen } from '../contact/testing';
import { ExperienceScreen } from './ExperienceScreen';

const placeKeys = () => within(screen.getByRole('group', { name: 'Опыт' })).getAllByRole('button');

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  // jsdom не раскладывает страницу: все куски ленты ниже линии чтения
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, window.innerHeight, 0, 0),
  );
});

describe('ExperienceScreen', () => {
  it('печатает все места одной лентой с заголовками блоков', () => {
    renderScreen(<ExperienceScreen />, makeContent());
    const tape = screen.getByRole('region', { name: 'Чек' });
    for (const id of [1, 2, 3, 4]) {
      expect(within(tape).getByRole('heading', { name: `Компания ${id}` })).toBeInTheDocument();
      expect(within(tape).getByText(`Проект ${id}`)).toBeInTheDocument();
    }
    expect(within(tape).getAllByText('Проект')).toHaveLength(4);
    expect(within(tape).getAllByText('Обязанности и достижения')).toHaveLength(4);
    expect(within(tape).getAllByText('Технологии')).toHaveLength(4);
    expect(within(tape).getByText('Резюме целиком')).toHaveAttribute('href', '/resume');
  });

  it('до четырёх мест клавиши столбиком', () => {
    const { container } = renderScreen(<ExperienceScreen />, makeContent());
    expect(placeKeys()).toHaveLength(4);
    expect(container.querySelector('.places.list')).not.toBeNull();
  });

  it('пятое место из админки появляется на ленте и на клавише, клавиши встают в две колонки', () => {
    const jobs = [1, 2, 3, 4, 5].map((id) => makeJob(id));
    const { container } = renderScreen(<ExperienceScreen />, makeContent({ jobs }));
    expect(placeKeys()).toHaveLength(5);
    expect(placeKeys()[4]).toHaveTextContent('К5');
    expect(screen.getByRole('heading', { name: 'Компания 5' })).toBeInTheDocument();
    expect(container.querySelector('.places.columns')).not.toBeNull();
  });

  it('девятое место остаётся на ленте без клавиши', () => {
    const jobs = Array.from({ length: 9 }, (_, index) => makeJob(index + 1));
    renderScreen(<ExperienceScreen />, makeContent({ jobs }));
    expect(placeKeys()).toHaveLength(8);
    expect(screen.getByRole('heading', { name: 'Компания 9' })).toBeInTheDocument();
  });

  it('клавиша места прокручивает ленту к нему и меняет табло', () => {
    renderScreen(<ExperienceScreen />, makeContent());
    expect(screen.getByText('Строка табло первого места')).toBeInTheDocument();
    expect(placeKeys()[0]).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(placeKeys()[1]!);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(placeKeys()[1]).toHaveAttribute('aria-pressed', 'true');
    expect(placeKeys()[0]).toHaveAttribute('aria-pressed', 'false');
    // для второго места строки в админке нет: на табло название места и годы
    expect(document.querySelector('.display-line')).toHaveTextContent('К2');
  });

  it('подписи на английском, содержимое как пришло из API', () => {
    renderScreen(<ExperienceScreen />, makeContent(), 'en');
    expect(screen.getAllByText('Responsibilities and achievements')).toHaveLength(4);
    expect(screen.getByText('Full resume')).toBeInTheDocument();
    expect(screen.getByText('Проект 1')).toBeInTheDocument();
  });

  it('пока данных нет, чек печатается, а не пустой экран', () => {
    renderScreen(<ExperienceScreen />, null);
    expect(screen.getByRole('status')).toHaveTextContent('Печать…');
  });
});
