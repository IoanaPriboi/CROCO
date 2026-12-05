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

it('distinguishes known viewport positions from unknown periods and filters them from probe events', () => {
  const events: TrialEvent[] = [
    { trialId: 'tree1', attempt: 1, kind: 'trialStart', tMs: 0 },
    { trialId: 'tree1', attempt: 1, kind: 'cursorSample', tMs: 50, x: .3, y: .4, data: { known: true, source: 'held', buttons: 0 } },
    { trialId: 'tree1', attempt: 1, kind: 'cursorSample', tMs: 100, data: { known: false, reason: 'pointer-left' } },
  ];
  render(<EventLog events={events} />);
  fireEvent.change(screen.getByLabelText('Event stream'), { target: { value: 'cursor' } });
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByText(/viewport x 0.300, y 0.400, held, buttons 0/)).toBeInTheDocument();
  expect(screen.getByText(/position unknown: pointer-left/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Event stream'), { target: { value: 'probes' } });
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByText(/trialStart/)).toBeInTheDocument();
});
