/**
 * src/components/CalcShell.tsx — the chrome every PREMIUM calculator sits inside.
 *
 * `CalcShell` owns the big score, the % of Target bar, the tier guard, the
 * implausible-TEI prompt and both save paths, so it is exercised here directly
 * with a stub `compute` rather than through one of the four screens.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalcShell, RingRow } from '../../src/components/CalcShell';
import {
  DEFAULT_TARGET,
  EFFECTIVE_RANGES,
  LIMITS,
  displayTei,
} from '../../src/lib/tei';
import { colors } from '../../src/theme';
import { formatSessionDate, useStore } from '../../src/store';
import { makeAuth, renderCalc } from '../helpers/calcRender';
import {
  pickFifteenthOfLastMonth,
  todayAndTomorrowCells,
} from '../helpers/datePicker';
import { pressSaveSkippingNotes } from '../helpers/save';

jest.mock('../../src/lib/supabase', () => ({ supabase: {} }));
jest.mock('../../src/auth', () => ({ useAuth: jest.fn() }));
jest.mock('../../src/lib/sessions', () => ({
  saveSession: jest.fn(async () => ({ error: null })),
}));
jest.mock('../../src/lib/plans', () => ({
  savePlan: jest.fn(async () => ({ error: null })),
}));

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { useAuth } = require('../../src/auth');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { saveSession } = require('../../src/lib/sessions');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { savePlan } = require('../../src/lib/plans');

function auth(tier: 'elemental' | 'basic' | 'premium' | null = 'premium') {
  (useAuth as jest.Mock).mockReturnValue(makeAuth(tier));
}

beforeEach(() => {
  auth('premium');
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  (router as unknown as { canGoBack: jest.Mock }).canGoBack = jest.fn(() => true);
});

interface ShellOptions {
  tei?: number;
  complete?: boolean;
  showRangesPill?: boolean;
  calculator?: 'standard' | 'breakdown' | 'circuit' | 'cardio' | 'yoga';
  saveFields?: Record<string, number | null>;
  children?: React.ReactNode;
}

function renderShell(options: ShellOptions = {}) {
  const {
    tei = 13.78,
    complete = true,
    showRangesPill = false,
    calculator = 'yoga',
    saveFields = { cardioMinutes: 41, yogaMinutes: 53, exertionPercent: 80 },
    children = <RingRow><Text>ring slot</Text></RingRow>,
  } = options;

  const compute = jest.fn(() => tei);

  const result = renderCalc(
    <CalcShell
      calculator={calculator}
      sessionLabel="YOGA Training"
      complete={complete}
      compute={compute}
      saveFields={saveFields as never}
      showRangesPill={showRangesPill}
    >
      {children}
    </CalcShell>,
  );

  return Object.assign(result, { compute });
}

const pressCalculate = () => fireEvent.press(screen.getByText('Calculate TEI'));
const pressSave = () => pressSaveSkippingNotes();

describe('CalcShell — rendering', () => {
  it('renders the stacked lockup, session block, label and both CTAs', () => {
    renderShell();

    for (const word of ['TOTAL', 'EFFECT', 'INDEX', 'TEI']) {
      expect(screen.getByText(word)).toBeTruthy();
    }
    expect(screen.getByText('This Session')).toBeTruthy();
    expect(screen.getByText('of Target')).toBeTruthy();
    expect(screen.getByText('YOGA Training')).toBeTruthy();
    expect(screen.getByText('Calculate TEI')).toBeTruthy();
    expect(screen.getByText('SAVE')).toBeTruthy();
  });

  it('renders the rings its screen supplies', () => {
    renderShell({ children: <RingRow><Text>ring slot</Text></RingRow> });
    expect(screen.getByText('ring slot')).toBeTruthy();
  });

  it('opens with a score of 0 and 0% of target', () => {
    renderShell();
    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.getByText('0%')).toBeTruthy();
  });

  it('does not crash with an empty session draft', () => {
    expect(() =>
      renderShell({ complete: false, saveFields: { cardioMinutes: 0 } }),
    ).not.toThrow();
  });

  it('shows the Effective Ranges pill only when asked', () => {
    const { unmount } = renderShell({ showRangesPill: false });
    expect(screen.queryByText('Effective Ranges')).toBeNull();
    unmount();

    renderShell({ showRangesPill: true });
    fireEvent.press(screen.getByText('Effective Ranges'));
    expect(router.push).toHaveBeenCalledWith('/ranges');
  });
});

describe('CalcShell — Interpret Score', () => {
  // Ken's 11 Nov 2026 edits: every calculator gets it, even with the
  // Effective Ranges pill turned off.
  it('always offers the score interpretation chart', () => {
    renderShell({ showRangesPill: false });
    expect(screen.getByText('Interpret Score')).toHaveStyle({ color: colors.green });
    fireEvent.press(screen.getByLabelText('Interpret Score'));
    expect(router.push).toHaveBeenCalledWith('/training-scale');
  });

  it('keeps the score after Interpret Score and back, even if the screen is rebuilt', () => {
    const { remount, compute } = renderShell({ tei: 13.78 });
    pressCalculate();
    fireEvent.press(screen.getByLabelText('Interpret Score'));
    remount();
    expect(screen.getByText(String(displayTei(13.78)))).toBeTruthy();
    // Restored, not re-computed.
    expect(compute).toHaveBeenCalledTimes(1);
  });
});

describe('CalcShell — calculate', () => {
  it('calls compute only on demand and shows the rounded score', () => {
    const { compute } = renderShell({ tei: 13.78 });

    expect(compute).not.toHaveBeenCalled();

    pressCalculate();

    expect(compute).toHaveBeenCalledTimes(1);
    expect(screen.getByText(String(displayTei(13.78)))).toBeTruthy();
  });

  it.each([
    [0, 0],
    [3.4, 3],
    [13.78, 14],
    [22.5, 23],
    [58.7, 59],
  ])('rounds a TEI of %f to %i via displayTei', (tei, expected) => {
    renderShell({ tei });
    pressCalculate();
    expect(screen.getByText(String(expected))).toBeTruthy();
    expect(displayTei(tei)).toBe(expected);
  });

  it('does nothing when the screen is incomplete', () => {
    const { compute } = renderShell({ complete: false });
    pressCalculate();
    expect(compute).not.toHaveBeenCalled();
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('disables the Calculate CTA when incomplete', () => {
    renderShell({ complete: false });
    expect(screen.getByText('Calculate TEI').props.style.color).toBe('#5A5A5A');
  });
});

describe('CalcShell — over-range score colour', () => {
  it(`draws the score orange at or below LIMITS.tei.overAt (${LIMITS.tei.overAt})`, () => {
    renderShell({ tei: LIMITS.tei.overAt });
    pressCalculate();

    const node = screen.getByText(String(displayTei(LIMITS.tei.overAt)));
    expect(node.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ color: colors.orange }),
      ]),
    );
  });

  it(`draws the score red above LIMITS.tei.overAt (${LIMITS.tei.overAt})`, () => {
    const tei = LIMITS.tei.overAt + 0.5;
    renderShell({ tei });
    pressCalculate();

    const node = screen.getByText(String(displayTei(tei)));
    expect(node.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ color: colors.red })]),
    );
  });

  // SUSPECTED BUG: the red state keys off the raw TEI while the glyph shows
  // the ROUNDED score, so a TEI of 22.4 renders as "22" — the exact value of
  // LIMITS.tei.overAt — yet is painted red, and 21.6 renders as "22" in
  // orange. Two identical-looking scores get opposite treatments.
  it('SUSPECTED BUG: a rounded score of 22 renders red or orange depending on the hidden decimal', () => {
    const { unmount } = renderShell({ tei: 22.4 });
    pressCalculate();
    expect(screen.getByText('22').props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ color: colors.red })]),
    );
    unmount();

    renderShell({ tei: 21.6 });
    pressCalculate();
    expect(screen.getByText('22').props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ color: colors.orange }),
      ]),
    );
  });
});

describe('CalcShell — implausible TEI prompt', () => {
  it(`prompts above LIMITS.tei.implausibleAbove (${LIMITS.tei.implausibleAbove})`, () => {
    const tei = LIMITS.tei.implausibleAbove + 5.7;
    const { store } = renderShell({ tei });

    pressCalculate();

    expect(store.toast()).toBe(
      `TEI ${tei.toFixed(0)} is beyond a survivable workload — you may need to review how you are defining your data.`,
    );
  });

  it('does not prompt exactly at the threshold', () => {
    const { store } = renderShell({ tei: LIMITS.tei.implausibleAbove });
    pressCalculate();
    expect(store.toast()).toBeNull();
  });

  it('does not prompt for an ordinary score', () => {
    const { store } = renderShell({ tei: 13.78 });
    pressCalculate();
    expect(store.toast()).toBeNull();
  });
});

describe('CalcShell — % of Target bar', () => {
  it('measures against the WEEKLY range when none has been chosen', () => {
    const tei = 13.78;
    renderShell({ tei });
    pressCalculate();

    const pct = Math.round((tei / DEFAULT_TARGET) * 100);
    expect(screen.getByText(`${pct}%`)).toBeTruthy();
  });

  it('clamps the bar to 100% for a score above the target', () => {
    renderShell({ tei: DEFAULT_TARGET * 3 });
    pressCalculate();
    expect(screen.getByText('100%')).toBeTruthy();
  });

  it('clamps the bar to 0% for a negative score', () => {
    renderShell({ tei: -20 });
    pressCalculate();
    expect(screen.getByText('0%')).toBeTruthy();
  });

  // The fallback denominator is the WEEKLY target, not LIMITS.tei.max — that
  // is a SINGLE-SESSION ceiling (33) and measuring against it read far too
  // high for a user who never visited Ranges. Ken's 19 Oct 2026 edits set the
  // target at the LOWER end of the range plus 10%: 55 → 60.5.
  it('defaults to the WEEKLY lower bound plus 10% rather than the single-session ceiling', () => {
    const weekly = EFFECTIVE_RANGES.find((r) => r.label === 'WEEKLY')!;
    expect(DEFAULT_TARGET).toBeCloseTo(weekly.min * 1.1);
    expect(DEFAULT_TARGET).toBeCloseTo(60.5);
    expect(LIMITS.tei.max).toBe(33);

    renderShell({ tei: 16.5 });
    pressCalculate();

    // 27% of 60.5 — not 15% of the upper 111, nor 50% of the ceiling.
    expect(screen.getByText('27%')).toBeTruthy();
    expect(screen.queryByText('15%')).toBeNull();
    expect(screen.queryByText('50%')).toBeNull();
  });
});

describe('CalcShell — tier guard', () => {
  it('bounces a non-Premium user to /home', () => {
    auth('basic');
    renderShell();
    expect(router.replace).toHaveBeenCalledWith('/home');
  });

  it('bounces an Elemental user to /home', () => {
    auth('elemental');
    renderShell();
    expect(router.replace).toHaveBeenCalledWith('/home');
  });

  it('waits rather than bouncing while the profile is still null', () => {
    auth(null);
    renderShell();
    expect(router.replace).not.toHaveBeenCalledWith('/home');
  });

  it('lets a Premium user stay', () => {
    auth('premium');
    renderShell();
    expect(router.replace).not.toHaveBeenCalledWith('/home');
  });
});

describe('CalcShell — save', () => {
  it('refuses to save before a calculation', async () => {
    const { store } = renderShell();

    pressSave();

    await waitFor(() =>
      expect(store.toast()).toBe('Calculate the TEI before saving.'),
    );
    expect(saveSession).not.toHaveBeenCalled();
  });

  it('persists the calculated score with its calculator id and save fields', async () => {
    const { store } = renderShell({
      tei: 16.5,
      calculator: 'yoga',
      saveFields: { cardioMinutes: 41, yogaMinutes: 53, exertionPercent: 80 },
    });

    const beforeSave = Date.now();
    pressCalculate();
    pressSave();

    await waitFor(() => expect(saveSession).toHaveBeenCalled());
    expect(saveSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        calculator: 'yoga',
        tei: 16.5,
        cardioMinutes: 41,
        yogaMinutes: 53,
        exertionPercent: 80,
        // Unused variables are nulled out on the row.
        sets: null,
        restSeconds: null,
        breakdowns: null,
        exercises: null,
        circuits: null,
      }),
    );
    const { performedAt } = (saveSession as jest.Mock).mock.calls[0][0];
    expect(performedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(Date.parse(performedAt)).toBeGreaterThanOrEqual(beforeSave);
    expect(Date.parse(performedAt)).toBeLessThanOrEqual(Date.now());
    await waitFor(() => expect(store.toast()).toBe('Saved — TEI 16.50'));
  });

  it('reports a save failure inside the notes pop-up, which stays open', async () => {
    (saveSession as jest.Mock).mockResolvedValueOnce({ error: 'offline' });
    renderShell({ tei: 16.5 });

    pressCalculate();
    pressSave();

    await waitFor(() => expect(screen.getByText('Could not save: offline')).toBeTruthy());
    expect(screen.getByLabelText('Save this session without notes')).toBeTruthy();
  });

  it('tells an Elemental user that saving needs a paid tier', async () => {
    auth('elemental');
    const { store } = renderShell({ tei: 16.5 });

    pressCalculate();
    pressSave();

    await waitFor(() =>
      expect(store.toast()).toBe('Saving sessions needs TEI Basic or Premium.'),
    );
    expect(saveSession).not.toHaveBeenCalled();
  });

  // The tier guard at the top of the component is an effect, so a Basic user
  // can press SAVE before the redirect lands. persist() gates on premium
  // itself rather than merely excluding Elemental.
  it('refuses to persist a Premium session for a Basic user who wins the redirect race', async () => {
    auth('basic');
    const { store } = renderShell({ tei: 16.5, calculator: 'circuit' });

    expect(router.replace).toHaveBeenCalledWith('/home');

    pressCalculate();
    pressSave();

    await waitFor(() =>
      expect(store.toast()).toBe('Saving sessions needs TEI Basic or Premium.'),
    );
    expect(saveSession).not.toHaveBeenCalled();
  });

  // Same `saved` guard app/calculator.tsx uses: SAVE is single-shot, so a
  // second press must not write a duplicate row.
  it('writes only one row however often SAVE is pressed', async () => {
    const { store } = renderShell({ tei: 16.5 });

    pressCalculate();
    pressSave();
    await waitFor(() => expect(saveSession).toHaveBeenCalledTimes(1));

    pressSave();
    await waitFor(() =>
      expect(store.toast()).toBe('This session is already saved.'),
    );
    expect(saveSession).toHaveBeenCalledTimes(1);
  });

  // `tei` is a snapshot from Calculate while SAVE writes the live fields, so an
  // edit in between must clear the score rather than pair it with new inputs.
  it('clears the score when an input changes, so SAVE cannot pair it with new inputs', async () => {
    function LiveShell() {
      const { session } = useStore();
      return (
        <CalcShell
          calculator="cardio"
          sessionLabel="CARDIO Training"
          complete
          compute={() => (session.cardioMinutes ?? 0) / 4}
          saveFields={{ cardioMinutes: session.cardioMinutes ?? 0 }}
        >
          <Text>ring slot</Text>
        </CalcShell>
      );
    }
    const { store } = renderCalc(<LiveShell />, { seed: { cardioMinutes: 40 } });

    pressCalculate();
    expect(screen.getByText(String(displayTei(10)))).toBeTruthy();

    store.set('cardioMinutes', 60);
    expect(screen.getByText('0')).toBeTruthy();
    pressSave();
    expect(store.toast()).toBe('Calculate the TEI before saving.');
    expect(saveSession).not.toHaveBeenCalled();

    pressCalculate();
    pressSave();
    await waitFor(() =>
      expect(saveSession).toHaveBeenCalledWith(
        expect.objectContaining({ cardioMinutes: 60, tei: 15 }),
      ),
    );
  });

  // A failed write leaves the session unsaved, so SAVE must stay usable.
  it('allows a retry after a failed save', async () => {
    (saveSession as jest.Mock).mockResolvedValueOnce({ error: 'db down' });
    const { store } = renderShell({ tei: 16.5 });

    pressCalculate();
    pressSave();
    await waitFor(() => expect(screen.getByText('Could not save: db down')).toBeTruthy());

    // Retry from the pop-up that is still open.
    fireEvent.press(screen.getByLabelText('Save this session without notes'));
    await waitFor(() => expect(saveSession).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(store.toast()).toBe('Saved — TEI 16.50'));
  });
});

describe('CalcShell — planner mode', () => {
  beforeEach(() => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ plan: '2026-05-01' });
  });

  it('saves a plan for the requested day and returns to /plan', async () => {
    const { store } = renderShell({ tei: 16.5, calculator: 'yoga' });

    pressCalculate();
    pressSave();

    await waitFor(() => expect(savePlan).toHaveBeenCalled());
    expect(savePlan).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        plannedFor: '2026-05-01',
        calculator: 'yoga',
        tei: 16.5,
      }),
    );
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/plan'));
    expect(store.toast()).toBe('Planned — TEI 16.50');
    expect(saveSession).not.toHaveBeenCalled();
  });

  it('reports a plan failure and stays on the screen', async () => {
    (savePlan as jest.Mock).mockResolvedValueOnce({ error: 'db down' });
    const { store } = renderShell({ tei: 16.5 });

    pressCalculate();
    pressSave();

    await waitFor(() =>
      expect(store.toast()).toBe('Could not save plan: db down'),
    );
    expect(router.replace).not.toHaveBeenCalledWith('/plan');
  });

  it('tells an Elemental user that planning needs Premium', async () => {
    auth('elemental');
    const { store } = renderShell({ tei: 16.5 });

    pressCalculate();
    pressSave();

    await waitFor(() =>
      expect(store.toast()).toBe('Planning needs TEI Premium.'),
    );
    expect(savePlan).not.toHaveBeenCalled();
  });

  // Plans and sessions must store the same number for the same workload, or
  // a later plan-vs-actual comparison is comparing different precisions.
  it('rounds the planned TEI to 2dp, exactly as a session row is', async () => {
    const messy = 19.060000000000002;
    renderShell({ tei: messy });

    pressCalculate();
    pressSave();

    await waitFor(() => expect(savePlan).toHaveBeenCalled());
    expect((savePlan as jest.Mock).mock.calls[0][0].tei).toBe(19.06);
  });
});

describe('CalcShell — navigation and stubs', () => {
  it('uses router.back() when there is history', () => {
    (router as unknown as { canGoBack: jest.Mock }).canGoBack = jest.fn(
      () => true,
    );
    renderShell();
    fireEvent.press(screen.getByLabelText('Back'));
    expect(router.back).toHaveBeenCalled();
  });

  it('falls back to /session-type when there is no history', () => {
    (router as unknown as { canGoBack: jest.Mock }).canGoBack = jest.fn(
      () => false,
    );
    renderShell();
    fireEvent.press(screen.getByLabelText('Back'));
    expect(router.replace).toHaveBeenCalledWith('/session-type');
  });

  it('goes to /home once a score has been calculated', () => {
    // The session is finished at that point, so returning to the selector
    // would invite the user to re-pick a type they had already logged.
    (router as unknown as { canGoBack: jest.Mock }).canGoBack = jest.fn(
      () => true,
    );
    renderShell();
    pressCalculate();
    fireEvent.press(screen.getByLabelText('Back'));
    expect(router.replace).toHaveBeenCalledWith('/home');
    expect(router.back).not.toHaveBeenCalled();
  });

  it('still uses history when nothing has been calculated yet', () => {
    (router as unknown as { canGoBack: jest.Mock }).canGoBack = jest.fn(
      () => true,
    );
    renderShell();
    fireEvent.press(screen.getByLabelText('Back'));
    expect(router.back).toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalledWith('/home');
  });

});

describe('CalcShell — session date', () => {
  it('the session-date ellipsis opens a picker that allows no future days', () => {
    const { store } = renderShell();
    fireEvent.press(screen.getByLabelText('Change session date'));

    const { today, tomorrow } = todayAndTomorrowCells();
    expect(today.props.accessibilityState?.disabled).toBe(false);
    if (tomorrow) expect(tomorrow.props.accessibilityState?.disabled).toBe(true);
    expect(
      screen.getByLabelText('Next month').props.accessibilityState?.disabled,
    ).toBe(true);
    expect(store.toast()).toBeNull();
  });

  it('a picked date replaces the shown date and is what SAVE stamps', async () => {
    const { store } = renderShell({ tei: 16.5 });
    expect(store.current().dateChosen).toBeFalsy();

    fireEvent.press(screen.getByLabelText('Change session date'));
    const picked = pickFifteenthOfLastMonth(new Date(store.current().date));

    expect(store.current().date).toBe(picked.toISOString());
    expect(store.current().dateChosen).toBe(true);
    expect(screen.getByText(formatSessionDate(picked.toISOString()))).toBeTruthy();

    pressCalculate();
    pressSave();
    await waitFor(() => expect(saveSession).toHaveBeenCalled());
    expect(
      (saveSession as jest.Mock).mock.calls[0][0].performedAt,
    ).toBe(picked.toISOString());
  });

  it('cancelling the picker leaves the date alone', () => {
    const { store } = renderShell();
    const before = store.current().date;
    fireEvent.press(screen.getByLabelText('Change session date'));
    fireEvent.press(screen.getByLabelText('Previous month'));
    fireEvent.press(screen.getByText('Cancel'));
    expect(store.current().date).toBe(before);
    expect(store.current().dateChosen).toBeFalsy();
  });
});
