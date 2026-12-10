import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { VARIABLE_EFFECTS, VariableEffects } from '../../src/components/VariableEffects';

jest.mock('../../src/lib/supabase');

const TAB = 'How each variable affects the session';
const PANEL = 'Close how each variable affects the session';

/** Let the slide animation run to the end. */
function settle() {
  act(() => {
    jest.advanceTimersByTime(1000);
  });
}

describe('VariableEffects (Ken, Dec 2026)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('starts closed, with only the edge tab', () => {
    render(<VariableEffects />);
    expect(screen.getByLabelText(TAB)).toBeTruthy();
    expect(screen.queryByText('DIFFICULTY')).toBeNull();
  });

  it('opens the four variables and their effects from the tab', () => {
    render(<VariableEffects />);
    fireEvent.press(screen.getByLabelText(TAB));
    settle();
    for (const item of VARIABLE_EFFECTS) {
      expect(screen.getByText(item.variable)).toBeTruthy();
      expect(screen.getByText(item.effect)).toBeTruthy();
    }
    expect(screen.getAllByText('- affect -')).toHaveLength(4);
    expect(screen.getByText(/the Session/)).toBeTruthy();
  });

  it('closes when the gray panel is tapped', () => {
    render(<VariableEffects />);
    fireEvent.press(screen.getByLabelText(TAB));
    settle();
    fireEvent.press(screen.getByLabelText(PANEL));
    settle();
    expect(screen.queryByText('DIFFICULTY')).toBeNull();
    expect(screen.getByLabelText(TAB)).toBeTruthy();
  });

  it('keeps the four effect words reachable by screen readers', () => {
    // As one accessible button the gray panel swallowed its children, so
    // VoiceOver could not reach DIFFICULTY/INTENSITY/POWER/ENERGY.
    render(<VariableEffects />);
    fireEvent.press(screen.getByLabelText(TAB));
    settle();
    expect(screen.getByLabelText(PANEL)).toHaveProp('accessible', false);
    for (const item of VARIABLE_EFFECTS) {
      expect(
        screen.getByRole('button', { name: `What ${item.effect.toLowerCase()} means` }),
      ).toBeTruthy();
    }
  });

  it('closes from the tab on the open panel', () => {
    render(<VariableEffects />);
    fireEvent.press(screen.getByLabelText(TAB));
    settle();
    fireEvent.press(screen.getByLabelText('Hide how each variable affects the session'));
    settle();
    expect(screen.queryByText('DIFFICULTY')).toBeNull();
  });

  it.each(VARIABLE_EFFECTS.map((e) => [e.effect, e.body]))(
    'tapping %s explains it instead of closing',
    (effect, body) => {
      render(<VariableEffects />);
      fireEvent.press(screen.getByLabelText(TAB));
      settle();
      fireEvent.press(screen.getByLabelText(`What ${effect.toLowerCase()} means`));
      expect(screen.getByText(body)).toBeTruthy();
      // The panel is still there under the explanation.
      expect(screen.getByLabelText(PANEL)).toBeTruthy();
    },
  );

  it('sets the four effects 2 × 2 over the phone’s 2 × 2 rings', () => {
    render(<VariableEffects />);
    fireEvent(screen.getByTestId('variable-effects-area'), 'layout', {
      nativeEvent: { layout: { width: 400, height: 350 } },
    });
    fireEvent.press(screen.getByLabelText(TAB));
    settle();
    expect(screen.getByTestId('effect-cell-DIFFICULTY')).toHaveStyle({ width: '50%' });
  });

  it('sets the four effects in one row over the iPad’s single row of rings', () => {
    render(<VariableEffects />);
    fireEvent(screen.getByTestId('variable-effects-area'), 'layout', {
      nativeEvent: { layout: { width: 1000, height: 170 } },
    });
    fireEvent.press(screen.getByLabelText(TAB));
    settle();
    for (const item of VARIABLE_EFFECTS) {
      expect(screen.getByTestId(`effect-cell-${item.effect}`)).toHaveStyle({
        width: '25%',
        height: '100%',
      });
    }
  });

  it('uses Ken’s wording for the four explanations', () => {
    expect(VARIABLE_EFFECTS.map((e) => `${e.effect} – ${e.body}`)).toEqual([
      'DIFFICULTY – The volume of exertion is simple addition for creating results.',
      'INTENSITY – The concentrated management of energy multiplies the effect of exertion.',
      'POWER – The level of force used changes the amount of exertion, which controls all outcomes.',
      'ENERGY – The efficient use of oxygen to prepare, sustain and recover from exertion.',
    ]);
  });
});
