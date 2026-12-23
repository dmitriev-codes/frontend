import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ContactScreen } from './ContactScreen';
import { makeContent, renderScreen } from './testing';

const tape = () => screen.getByRole('region', { name: 'Чек' });

describe('ContactScreen', () => {
  it('Telegram первым, затем почта и языки', () => {
    renderScreen(<ContactScreen />, makeContent());
    const links = within(tape()).getAllByRole('link');
    expect(links[0]).toHaveAttribute('href', 'https://t.me/dmitriev_work');
    expect(within(tape()).getByText('work.danil.dmitriev@gmail.com')).toHaveAttribute(
      'href',
      'mailto:work.danil.dmitriev@gmail.com',
    );
    expect(within(tape()).getByText('Родной')).toBeInTheDocument();
    expect(within(tape()).getByRole('img', { name: /QR-код/ })).toBeInTheDocument();
  });

  it('созвон до этапа 6 не активен', () => {
    renderScreen(<ContactScreen />, makeContent());
    expect(screen.getByRole('button', { name: 'Созвон' })).toBeDisabled();
  });

  it('без Telegram в API остаётся почта', () => {
    const content = makeContent();
    renderScreen(
      <ContactScreen />,
      makeContent({ contacts: content.contacts.filter((item) => item.kind === 'email') }),
    );
    expect(screen.queryByText('@dmitriev_work')).toBeNull();
    expect(screen.getByRole('link', { name: 'Почта' })).toHaveAttribute(
      'href',
      'mailto:work.danil.dmitriev@gmail.com',
    );
  });

  it('подписи на английском', () => {
    renderScreen(<ContactScreen />, makeContent(), 'en');
    expect(screen.getByRole('button', { name: 'Call' })).toBeDisabled();
    expect(screen.getByText('Русский')).toBeInTheDocument();
  });
});
