// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

afterEach(cleanup);

describe('App', () => {
  it('shows a verdict for the preloaded example, with credit links', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Could be noise' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Akshaj V Nair' }).getAttribute('href')).toBe('https://akshajvnair.vercel.app');
    expect(screen.getByRole('link', { name: 'akx-vishnu on GitHub' }).getAttribute('target')).toBe('_blank');
  });
  it('switches examples', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'A real win on 200 cases' }));
    expect(screen.getByRole('heading', { name: 'Real gain' })).toBeTruthy();
  });
  it('explains bad input and shows the empty state', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Baseline run'), { target: { value: 'id,result\n1,maybe' } });
    expect(screen.getByRole('alert').textContent).toContain('not a score');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText(/Nothing to compare yet/)).toBeTruthy();
  });
});
