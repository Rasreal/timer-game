import { fireEvent, screen } from '@testing-library/react-native';

/**
 * Press a calculator's SAVE. A new session now opens the optional NOTES
 * pop-up first (Ken's Dec 2026 edits); when it appears, save without notes,
 * as most of these tests are about the session itself, not its notes.
 */
export function pressSaveSkippingNotes() {
  fireEvent.press(screen.getByText('SAVE'));
  const skip = screen.queryByLabelText('Save this session without notes');
  if (skip) fireEvent.press(skip);
}
