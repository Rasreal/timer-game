import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { YouTubeShort } from '../src/components/video/YouTubeShort';
import { EMBED_ORIGIN, embedHtml, embedUrl, fitVertical, isPlayerUrl } from '../src/lib/youtube';

describe('youtube helpers', () => {
  it('builds an inline embed URL that names its origin (YouTube error 153 otherwise)', () => {
    const url = embedUrl('dkmd_AUz5DA');
    expect(url.startsWith('https://www.youtube.com/embed/dkmd_AUz5DA?')).toBe(true);
    expect(url).toContain('playsinline=1');
    expect(url).toContain(`origin=${encodeURIComponent(EMBED_ORIGIN)}`);
  });

  it('refuses anything that is not an 11-character video id', () => {
    expect(() => embedUrl('"><script>')).toThrow();
    expect(() => embedUrl('https://youtube.com/shorts/dkmd_AUz5DA')).toThrow();
  });

  it('sends a referrer from the iframe', () => {
    expect(embedHtml('1KzIgTnhTLE')).toContain('referrerpolicy="strict-origin-when-cross-origin"');
  });

  it('lets the player load only YouTube embeds and its own page', () => {
    expect(isPlayerUrl('about:blank')).toBe(true);
    expect(isPlayerUrl(`${EMBED_ORIGIN}/`)).toBe(true);
    expect(isPlayerUrl('https://www.youtube.com/embed/xOuQiTQmrJw?x=1')).toBe(true);
    expect(isPlayerUrl('https://www.youtube.com/watch?v=xOuQiTQmrJw')).toBe(false);
    expect(isPlayerUrl('https://evil.example/')).toBe(false);
  });

  it('fits a 9:16 frame to the width, capped by the height', () => {
    expect(fitVertical(270, 1000)).toEqual({ width: 270, height: 480 });
    expect(fitVertical(400, 480)).toEqual({ width: 270, height: 480 });
  });
});

describe('<YouTubeShort>', () => {
  it('opens links that leave the player (e.g. the YouTube logo) outside the app', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    render(<YouTubeShort videoId="xOuQiTQmrJw" borderColor="#f80" />);
    fireEvent(screen.getByTestId('youtube-short'), 'layout', { nativeEvent: { layout: { width: 300 } } });
    const web = screen.getByTestId('webview');
    expect(web.props.onShouldStartLoadWithRequest({ url: 'https://www.youtube.com/watch?v=xOuQiTQmrJw' })).toBe(false);
    expect(open).toHaveBeenCalledWith('https://www.youtube.com/watch?v=xOuQiTQmrJw');
    expect(web.props.onShouldStartLoadWithRequest({ url: 'https://www.youtube.com/embed/xOuQiTQmrJw' })).toBe(true);
    open.mockRestore();
  });
});
