/**
 * Optional session notes (Ken's Dec 2026 edits): SAVE opens a NOTES pop-up,
 * and a saved session opened from Review has "Review Session Notes" beside
 * "Delete this Session".
 */
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import Calculator from '../../app/calculator';
import CircuitCalculator from '../../app/calc/circuit';
import type { SessionRow } from '../../src/lib/database.types';
import { makeAuth, renderCalc } from '../helpers/calcRender';

jest.mock('../../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../../src/auth', () => ({ useAuth: jest.fn() }));
jest.mock('../../src/lib/sessions', () => ({
  saveSession: jest.fn(async () => ({ error: null })),
  updateSession: jest.fn(async () => ({ data: null, error: null })),
  updateSessionNotes: jest.fn(async (_id: string, n: { title: string | null; notes: string | null }) => ({
    data: { notes_title: n.title, notes: n.notes },
    error: null,
  })),
  deleteSession: jest.fn(async () => ({ error: null })),
}));
jest.mock('../../src/lib/plans', () => ({
  savePlan: jest.fn(async () => ({ error: null })),
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { useAuth } = require('../../src/auth');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { saveSession, updateSessionNotes, savePlan } = {
  ...require('../../src/lib/sessions'),
  ...require('../../src/lib/plans'),
};

const INPUTS = { sets: 22, restSeconds: 55, exertionPercent: 77, cardioMinutes: 11 };

const SAVED: SessionRow = {
  id: 'session-42',
  user_id: 'user-1',
  performed_at: '2026-12-01T14:22:00.000Z',
  sets: 22,
  rest_seconds: 55,
  exertion_percent: 77,
  cardio_minutes: 11,
  breakdowns: null,
  exercises: null,
  circuits: null,
  yoga_minutes: null,
  notes_title: 'Heavy day',
  notes: 'Squats felt slow.',
  tei: 13.2,
  calculator: 'standard',
  created_at: '2026-12-01T14:23:00.000Z',
};

beforeEach(() => {
  (useAuth as jest.Mock).mockReturnValue(makeAuth('basic'));
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
});

function calculateAndSave() {
  fireEvent.press(screen.getByText('Calculate TEI'));
  fireEvent.press(screen.getByText('SAVE'));
}

describe('NOTES pop-up on SAVE', () => {
  it('opens instead of saving straight away', () => {
    renderCalc(<Calculator />, { seed: INPUTS });
    calculateAndSave();

    expect(screen.getByText(/Would you like to add any Notes/)).toBeTruthy();
    expect(screen.getByPlaceholderText('TITLE for These Notes (optional)')).toBeTruthy();
    expect(screen.getByPlaceholderText('Enter NOTES Here (optional)')).toBeTruthy();
    expect(saveSession).not.toHaveBeenCalled();
  });

  it('keeps "Save with NOTES" disabled until something is typed', () => {
    renderCalc(<Calculator />, { seed: INPUTS });
    calculateAndSave();

    fireEvent.press(screen.getByLabelText('Save with notes'));
    expect(saveSession).not.toHaveBeenCalled();
  });

  it('saves the session with its title and notes', async () => {
    const { store } = renderCalc(<Calculator />, { seed: INPUTS });
    calculateAndSave();

    fireEvent.changeText(screen.getByLabelText('Notes title'), 'Heavy day');
    fireEvent.changeText(screen.getByLabelText('Notes'), 'Squats felt slow.');
    fireEvent.press(screen.getByLabelText('Save with notes'));

    await waitFor(() => expect(saveSession).toHaveBeenCalledTimes(1));
    expect(saveSession).toHaveBeenCalledWith(
      expect.objectContaining({
        sets: 22,
        notes: { title: 'Heavy day', notes: 'Squats felt slow.' },
      }),
    );
    await waitFor(() => expect(store.toast()).toMatch(/^Saved — TEI/));
    expect(screen.queryByText(/Would you like to add any Notes/)).toBeNull();
  });

  it('"SAVE this Session without Notes" saves with no notes', async () => {
    renderCalc(<Calculator />, { seed: INPUTS });
    calculateAndSave();

    fireEvent.changeText(screen.getByLabelText('Notes'), 'typed then skipped');
    fireEvent.press(screen.getByLabelText('Save this session without notes'));

    await waitFor(() => expect(saveSession).toHaveBeenCalledTimes(1));
    expect(saveSession).toHaveBeenCalledWith(expect.objectContaining({ notes: null }));
  });

  it('✕ closes it without saving', () => {
    renderCalc(<Calculator />, { seed: INPUTS });
    calculateAndSave();

    fireEvent.press(screen.getByLabelText('Close notes'));
    expect(screen.queryByText(/Would you like to add any Notes/)).toBeNull();
    expect(saveSession).not.toHaveBeenCalled();
  });

  it('is not shown when saving a plan', async () => {
    (useAuth as jest.Mock).mockReturnValue(makeAuth('premium'));
    (useLocalSearchParams as jest.Mock).mockReturnValue({ plan: '2026-12-20' });
    renderCalc(<Calculator />, { seed: INPUTS });
    calculateAndSave();

    await waitFor(() => expect(savePlan).toHaveBeenCalled());
    expect(screen.queryByText(/Would you like to add any Notes/)).toBeNull();
  });

  it('also opens on the Premium calculators', async () => {
    (useAuth as jest.Mock).mockReturnValue(makeAuth('premium'));
    renderCalc(<CircuitCalculator />, {
      seed: { exercises: 4, circuits: 5, exertionPercent: 60, cardioMinutes: 10 },
    });
    calculateAndSave();

    fireEvent.changeText(screen.getByLabelText('Notes title'), 'Circuits');
    fireEvent.press(screen.getByLabelText('Save with notes'));
    await waitFor(() =>
      expect(saveSession).toHaveBeenCalledWith(
        expect.objectContaining({ calculator: 'circuit', notes: { title: 'Circuits', notes: null } }),
      ),
    );
  });
});

describe('Review Session Notes on a saved session', () => {
  it('sits beside Delete this Session', () => {
    renderCalc(<Calculator />, { load: SAVED });
    expect(screen.getByText('Review Session Notes')).toBeTruthy();
    expect(screen.getByText('Delete this Session')).toBeTruthy();
  });

  it('shows the saved notes and saves a change to them only', async () => {
    const { store } = renderCalc(<Calculator />, { load: SAVED });
    fireEvent.press(screen.getByLabelText('Review session notes'));

    expect(screen.getByDisplayValue('Heavy day')).toBeTruthy();
    expect(screen.getByDisplayValue('Squats felt slow.')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Notes'), 'Squats felt fast.');
    fireEvent.press(screen.getByLabelText('Save notes'));

    await waitFor(() =>
      expect(updateSessionNotes).toHaveBeenCalledWith('session-42', {
        title: 'Heavy day',
        notes: 'Squats felt fast.',
      }),
    );
    await waitFor(() => expect(store.toast()).toBe('Notes saved.'));
    expect(saveSession).not.toHaveBeenCalled();
  });

  it('does not offer to save until the notes change', () => {
    renderCalc(<Calculator />, { load: SAVED });
    fireEvent.press(screen.getByLabelText('Review session notes'));
    fireEvent.press(screen.getByLabelText('Save notes'));
    expect(updateSessionNotes).not.toHaveBeenCalled();
  });

  it('shows a failure in the pop-up', async () => {
    (updateSessionNotes as jest.Mock).mockResolvedValueOnce({ data: null, error: 'offline' });
    renderCalc(<Calculator />, { load: SAVED });
    fireEvent.press(screen.getByLabelText('Review session notes'));
    fireEvent.changeText(screen.getByLabelText('Notes title'), '');
    fireEvent.press(screen.getByLabelText('Save notes'));

    await waitFor(() => expect(screen.getByText('Could not save notes: offline')).toBeTruthy());
  });
});
