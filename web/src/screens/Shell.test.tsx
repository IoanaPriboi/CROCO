import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import App from '../App';

it('clearly marks the unfinished probe and does not offer a fake session', async () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Human or AI?' })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('Challenges are not available in this preview yet.');
  expect(screen.getByRole('button', { name: 'Start session' })).toBeDisabled();
  expect(document.querySelector('canvas, video')).toBeNull();

  const disclosure = screen.getByText('About this prototype');
  await userEvent.click(disclosure);
  expect(disclosure.closest('details')).toHaveAttribute('open');
  fireEvent.click(disclosure);
  expect(disclosure.closest('details')).not.toHaveAttribute('open');
});
