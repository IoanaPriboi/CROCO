import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { TrialEvent } from '../contracts';
import fixture from '../../../contracts/examples/session-full.synthetic.json';
import { EventLog } from './EventLog';

it('lets the operator inspect loading events beyond the first 200 without hiding them in the export', () => {
  render(<EventLog events={fixture.events as TrialEvent[]} />);
  const list = screen.getByRole('list');
  expect(within(list).queryByText(/loadingClose/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Show events for'), { target: { value: 'loading' } });
  expect(within(list).getByText(/loadingClose/)).toBeInTheDocument();
  expect(within(list).getAllByRole('listitem')).toHaveLength(3);
});
