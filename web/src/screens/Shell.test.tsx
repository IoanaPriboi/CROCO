import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import App from '../App';

it('explains local recording before starting and offers expandable prototype details', async () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Human or AI?' })).toBeVisible();
  expect(screen.getByText('Interactions are recorded and sent for analysis. Saving is optional.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Start session' })).toBeEnabled();
  expect(document.querySelector('canvas, video')).toBeNull();

  const disclosure = screen.getByText('About this prototype');
  await userEvent.click(disclosure);
  expect(disclosure.closest('details')).toHaveAttribute('open');
  fireEvent.click(disclosure);
  expect(disclosure.closest('details')).not.toHaveAttribute('open');
});
