import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders stub page heading and default api url attribute', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Сайт-визитка' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('data-api-url', '/api');
  });
});
