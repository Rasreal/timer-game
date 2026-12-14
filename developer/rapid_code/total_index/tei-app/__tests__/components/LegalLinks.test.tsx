import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { LegalLinks } from '../../src/components/LegalLinks';
import { LEGAL_URLS } from '../../src/lib/legal';

describe('LegalLinks', () => {
  let open: jest.SpyInstance;
  beforeEach(() => {
    open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  });
  afterEach(() => open.mockRestore());

  it.each([
    ['Privacy Policy', 'https://www.rhinoathletics.com/privacy-policy'],
    ['Terms of Service', 'https://www.rhinoathletics.com/terms-of-service'],
    ['Support', 'https://www.rhinoathletics.com/tei-support'],
  ])('%s opens %s', (label, url) => {
    render(<LegalLinks />);
    fireEvent.press(screen.getByLabelText(label));
    expect(open).toHaveBeenCalledWith(url);
  });

  it('does not throw when the browser cannot open', async () => {
    open.mockRejectedValueOnce(new Error('no browser'));
    render(<LegalLinks />);
    expect(() => fireEvent.press(screen.getByLabelText('Support'))).not.toThrow();
    await Promise.resolve();
  });

  it('uses https pages only', () => {
    Object.values(LEGAL_URLS).forEach((u) => expect(u).toMatch(/^https:\/\//));
  });
});
