import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Keyboard,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { InfoPopup } from './PopupCard';
import { useAccent } from '../theme';

/**
 * Ken's pre-submission edits (Dec 2026): what each calculator variable does
 * to the session. The four effects and their one-line explanations.
 */
export const VARIABLE_EFFECTS = [
  {
    variable: 'SETS',
    effect: 'DIFFICULTY',
    body: 'The volume of exertion is simple addition for creating results.',
  },
  {
    variable: 'SECONDS',
    effect: 'INTENSITY',
    body: 'The concentrated management of energy multiplies the effect of exertion.',
  },
  {
    variable: '% EXERT',
    effect: 'POWER',
    body: 'The level of force used changes the amount of exertion, which controls all outcomes.',
  },
  {
    variable: 'MINUTES',
    effect: 'ENERGY',
    body: 'The efficient use of oxygen to prepare, sustain and recover from exertion.',
  },
] as const;

/** How far the screen's content sits in from its edges (the calculator's padding). */
const EDGE = 20;
const DURATION = 220;

/**
 * The "How Each Variable Affects the Session" slide-out.
 *
 * Render it inside a relatively positioned wrapper around the four rings: a
 * small tab sits on the screen's left edge beside them, and tapping it slides
 * a gray panel out over the rings. Tapping anywhere on the panel, swiping it
 * left or tapping the tab again closes it. Tapping one of the four bold effect
 * words opens that word's explanation instead, like an information button.
 */
export function VariableEffects() {
  const accent = useAccent();
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  openRef.current = open;
  // Stays true while the closing slide plays, so the panel can animate out.
  const [shown, setShown] = useState(false);
  const [info, setInfo] = useState<{ title: string; body: string } | null>(null);
  const [size, setSize] = useState({ width: 360, height: 360 });
  const width = size.width;
  // On a wide screen (iPad) the four rings sit in one short row, so the four
  // effects go side by side, each over its own ring, instead of 2 × 2.
  const oneRow = size.width > size.height * 2;
  const x = useRef(new Animated.Value(-1000)).current;
  const hidden = -(width + EDGE * 2);

  function show() {
    Keyboard.dismiss();
    setShown(true);
    setOpen(true);
    openRef.current = true;
    Animated.timing(x, { toValue: 0, duration: DURATION, useNativeDriver: true }).start();
  }

  function hide() {
    setOpen(false);
    openRef.current = false;
    Animated.timing(x, { toValue: hidden, duration: DURATION, useNativeDriver: true }).start(
      // Unmount only if it was not reopened mid-slide.
      () => {
        if (!openRef.current) setShown(false);
      },
    );
  }

  // Keep the off-screen position in step with the measured width.
  useEffect(() => {
    if (!open) x.setValue(hidden);
  }, [hidden, open, x]);

  // Android's back button closes the panel before it leaves the screen.
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      hide();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const hideRef = useRef(hide);
  hideRef.current = hide;

  // A leftward drag follows the finger; far or fast enough closes it. Claimed
  // in the capture phase so a drag that starts on an effect word still swipes.
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) =>
        g.dx < -8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_e, g) => x.setValue(Math.min(0, g.dx)),
      onPanResponderRelease: (_e, g) => {
        if (g.dx < -50 || g.vx < -0.4) hideRef.current();
        else Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () =>
        Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
    }),
  ).current;

  return (
    <>
      {/* The closed tab, on the screen's left edge beside the rings. */}
      {!open && (
        <Pressable
          onPress={show}
          accessibilityRole="button"
          accessibilityLabel="How each variable affects the session"
          accessibilityState={{ expanded: false }}
          hitSlop={{ top: 10, bottom: 10, right: 14 }}
          style={[styles.tab, styles.tabClosed, { backgroundColor: accent }]}
        >
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      )}

      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="box-none"
        testID="variable-effects-area"
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          setSize({ width: w, height: h });
        }}
      >
        {shown && (
          <Animated.View
            {...swipe.panHandlers}
            pointerEvents={open ? 'auto' : 'none'}
            style={[styles.panelWrap, { transform: [{ translateX: x }] }]}
          >
            {/* Not one accessibility element: as a single button it hid the
                four effect words from VoiceOver/TalkBack. Screen-reader users
                close the panel with the open tab (or Android Back). */}
            <Pressable
              onPress={hide}
              accessible={false}
              accessibilityLabel="Close how each variable affects the session"
              style={[styles.panel, { borderColor: accent }]}
            >
              <View style={[styles.header, { backgroundColor: accent }]}>
                <Text style={styles.headerText}>
                  How Each <Text style={styles.headerBold}>Variable Affects</Text> the Session
                </Text>
              </View>
              <View style={styles.grid}>
                {VARIABLE_EFFECTS.map((item) => (
                  <View
                    key={item.variable}
                    testID={`effect-cell-${item.effect}`}
                    style={[styles.cell, oneRow && styles.cellRow]}
                  >
                    <Text style={styles.variable}>{item.variable}</Text>
                    <Text style={styles.affect}>- affect -</Text>
                    <Pressable
                      onPress={() => setInfo({ title: item.effect, body: item.body })}
                      accessibilityRole="button"
                      accessibilityLabel={`What ${item.effect.toLowerCase()} means`}
                      hitSlop={8}
                    >
                      <Text style={styles.effect}>{item.effect}</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </Pressable>
            {/* The open tab, on the panel's right edge, closes it too. */}
            <Pressable
              onPress={hide}
              accessibilityRole="button"
              accessibilityLabel="Hide how each variable affects the session"
              accessibilityState={{ expanded: true }}
              hitSlop={{ top: 10, bottom: 10, right: 10 }}
              style={[styles.tab, styles.tabOpen, { backgroundColor: accent }]}
            >
              <Text style={styles.chevron}>‹</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>

      <InfoPopup info={info} onClose={() => setInfo(null)} />
    </>
  );
}

const TAB_W = 13;

const styles = StyleSheet.create({
  tab: {
    position: 'absolute',
    top: '50%',
    width: TAB_W,
    height: 40,
    marginTop: -20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  tabClosed: {
    left: -EDGE,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
  },
  tabOpen: {
    right: -TAB_W,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
  },
  chevron: { color: '#111', fontSize: 18, fontWeight: '800', marginTop: -2 },
  panelWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: -EDGE,
    // Leaves room inside the screen's right padding for the open tab.
    right: 2,
    zIndex: 4,
  },
  panel: {
    flex: 1,
    backgroundColor: '#3A3A3A',
    borderWidth: 2,
    borderLeftWidth: 0,
    borderTopRightRadius: 14,
    borderBottomRightRadius: 14,
    paddingTop: 22,
    paddingBottom: 8,
    paddingLeft: EDGE,
    paddingRight: 8,
  },
  header: {
    position: 'absolute',
    top: -11,
    alignSelf: 'center',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  headerText: { color: '#111', fontSize: 12, fontWeight: '500' },
  headerBold: { fontWeight: '800' },
  grid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '50%',
    height: '50%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cellRow: { width: '25%', height: '100%' },
  variable: { color: '#F2F2F2', fontSize: 17, fontWeight: '700', letterSpacing: 0.5 },
  affect: { color: '#BDBDBD', fontSize: 12, marginTop: 1 },
  effect: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginTop: 2,
  },
});
