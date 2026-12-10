import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * A strip of the screen's own background over the status bar, so content
 * scrolled up does not run underneath the clock and battery (Dec 2026 QA on
 * the iPhone SE). Place it after the screen's ScrollView. `dark` also turns
 * the clock and battery black for the white screens, where the app-wide light
 * status bar was white on white.
 */
export function StatusBarScrim({ color, dark = false }: { color: string; dark?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <>
      {dark && <StatusBar style="dark" />}
      <View
        testID="status-bar-scrim"
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: insets.top,
          backgroundColor: color,
        }}
      />
    </>
  );
}
