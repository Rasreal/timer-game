import { createElement, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { embedUrl, fitVertical } from '../../lib/youtube';

/** Web build: the same vertical YouTube Short in a plain iframe. */
export function YouTubeShort({ videoId, borderColor }: { videoId: string; borderColor: string }) {
  const { height: screenHeight } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const frame = fitVertical(width, screenHeight * 0.6);

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="youtube-short">
      {width > 0 && (
        <View style={[styles.frame, frame, { borderColor }]}>
          {createElement('iframe', {
            src: embedUrl(videoId),
            title: 'YouTube video',
            referrerPolicy: 'strict-origin-when-cross-origin',
            allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
            allowFullScreen: true,
            style: { border: 0, width: '100%', height: '100%' },
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 14, alignItems: 'center' },
  frame: { borderWidth: 1.5, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
});
