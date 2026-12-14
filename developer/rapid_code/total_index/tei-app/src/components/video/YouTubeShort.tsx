import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import { EMBED_ORIGIN, embedHtml, fitVertical, isPlayerUrl } from '../../lib/youtube';

/** A vertical YouTube Short, played inside the app. */
export function YouTubeShort({ videoId, borderColor }: { videoId: string; borderColor: string }) {
  const { height: screenHeight } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const frame = fitVertical(width, screenHeight * 0.6);

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="youtube-short">
      {width > 0 && (
        <View style={[styles.frame, frame, { borderColor }]}>
          <WebView
            source={{ html: embedHtml(videoId), baseUrl: `${EMBED_ORIGIN}/` }}
            style={styles.web}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction
            scrollEnabled={false}
            bounces={false}
            originWhitelist={['*']}
            onLoadEnd={() => setLoading(false)}
            onShouldStartLoadWithRequest={(req) => {
              if (isPlayerUrl(req.url)) return true;
              Linking.openURL(req.url).catch(() => {});
              return false;
            }}
          />
          {loading && <ActivityIndicator style={StyleSheet.absoluteFill} color={borderColor} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 14, alignItems: 'center' },
  frame: { borderWidth: 1.5, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
  web: { flex: 1, backgroundColor: '#000' },
});
