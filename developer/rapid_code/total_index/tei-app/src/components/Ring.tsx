import { LinearGradient } from 'expo-linear-gradient';
import { useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, useAccent } from '../theme';
import { Ellipsis } from './Chrome';
import { useCalcRingSize } from './ringSize';

/**
 * The circular variable inputs used across every calculator screen.
 *
 *   - `variant="grid"`  the four flat rings on the calculator screen
 *   - `variant="hero"`  the large bevelled ring on each orange entry screen
 */
export function Ring({
  value,
  label,
  onEllipsis,
  variant = 'grid',
  onChange,
  overRange = false,
}: {
  value: number | null;
  label: string;
  onEllipsis?: () => void;
  variant?: 'grid' | 'hero';
  onChange?: (v: number | null) => void;
  overRange?: boolean;
}) {
  const accent = useAccent();
  const hero = variant === 'hero';
  // The calculator rings scale with the screen (Ken's 11 Nov 2026 edits);
  // their number, label, rim and dots scale with them.
  const gridSize = useCalcRingSize();
  const size = hero ? 236 : gridSize;
  const numberSize = hero ? 74 : Math.round(size * 0.4);
  const rim = Math.round(size * 0.09);
  const fieldWidth = hero ? 168 : Math.round(size * 0.8);
  const inputRef = useRef<TextInput>(null);

  // The ring graphic itself is the affordance: a press anywhere on the annulus
  // — including the ellipsis embedded in its bottom edge — opens the variable
  // support screen. The number field in the middle keeps its own touches so a
  // tap there focuses the input instead.
  // The embedded <Ellipsis> keeps the canonical `More about X` label, so the
  // ring wrapper takes a distinct one — two nodes sharing a label would make
  // every getByLabelText query ambiguous.
  // The annulus is not an accessibility element of its own: as one big
  // button it hid the number field and the "More about X" dots inside it, so
  // VoiceOver and TalkBack users could neither type a value nor reach the
  // support screen except through the whole ring. Screen readers now get the
  // field and the dots as separate items; touch behaviour is unchanged.
  const Circle = onEllipsis ? Pressable : View;
  const circlePressProps = onEllipsis
    ? {
        onPress: onEllipsis,
        accessible: false,
        accessibilityLabel: `${label} ring`,
        accessibilityHint: `Opens support for ${label}`,
      }
    : {};

  return (
    <View style={{ alignItems: 'center' }}>
      <Circle
        {...circlePressProps}
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: 'center',
            justifyContent: 'center',
          },
          hero ? styles.heroOuter : [styles.gridOuter, { borderWidth: rim }],
        ]}
      >
        {/* Inner well on the hero ring */}
        {hero && <View style={styles.heroWell} />}

        {/* Red over-range gradient from the top of the circle */}
        {overRange && (
          <View
            style={[
              styles.overRangeClip,
              hero
                ? { top: 26, left: 26, right: 26, bottom: 26, borderRadius: (size - 52) / 2 }
                : { top: -rim, left: -rim, right: -rim, bottom: -rim, borderRadius: size / 2 + rim },
            ]}
            pointerEvents="none"
          >
            <LinearGradient
              colors={['rgba(255,34,34,0.85)', 'rgba(255,34,34,0.25)', 'rgba(255,34,34,0)']}
              locations={[0, 0.18, 0.32]}
              style={StyleSheet.absoluteFill}
            />
          </View>
        )}

        {/* The generous inner tap area. It swallows its own presses so a tap
            on the number focuses the field instead of opening the support
            screen; only the surrounding annulus and the embedded ellipsis
            below it are the ring's press target. */}
        <Pressable
          onPress={() => inputRef.current?.focus()}
          disabled={!onChange}
          accessible={false}
          style={{
            alignItems: 'center',
            marginTop: hero ? -10 : -4,
            width: fieldWidth,
          }}
        >
          {onChange ? (
            <TextInput
              ref={inputRef}
              value={value === null ? '' : String(value)}
              onChangeText={(raw) => {
                const digits = raw.replace(/[^0-9]/g, '');
                onChange(digits === '' ? null : Number(digits));
              }}
              keyboardType="number-pad"
              // No variable goes past three digits (rest tops out at 240), and
              // a longer entry ran out of the circle.
              maxLength={3}
              // Typing replaces the value rather than appending to it, which
              // matters when correcting a saved session.
              selectTextOnFocus
              placeholder="- -"
              placeholderTextColor="#5A5A5A"
              accessibilityLabel={label}
              selectionColor={accent}
              style={{
                width: fieldWidth,
                height: numberSize + 12,
                textAlign: 'center',
                textAlignVertical: 'center',
                color: colors.text,
                fontSize: numberSize,
                lineHeight: numberSize + 10,
                fontWeight: '700',
                letterSpacing: -2,
                padding: 0,
              }}
            />
          ) : (
            <Text
              style={{
                height: numberSize + 12,
                fontSize: numberSize,
                lineHeight: numberSize + 10,
                textAlign: 'center',
                fontWeight: '700',
                letterSpacing: value === null ? 0 : -2,
                color: value === null ? '#5A5A5A' : colors.text,
              }}
            >
              {value === null ? '- -' : String(value)}
            </Text>
          )}
          <Text
            style={{
              fontSize: hero ? 25 : Math.max(14, Math.round(size * 0.105)),
              color: '#D8D8D8',
              marginTop: hero ? 0 : -1,
            }}
          >
            {label}
          </Text>
        </Pressable>

        {/* Embedded in the bottom of the ring rather than sitting below it —
            Ken's original design, which saves the vertical space. */}
        {onEllipsis && (
          <View
            style={[styles.embeddedEllipsis, { bottom: hero ? 30 : gridEllipsisBottom(size, Platform.OS) }]}
            pointerEvents="box-none"
          >
            <Ellipsis onPress={onEllipsis} label={`More about ${label}`} />
          </View>
        )}
      </Circle>
    </View>
  );
}

/**
 * How far above the inner edge of a calculator ring its "•••" sits. The
 * label scales with the ring but the dots do not, so on a smaller ring
 * (iPhone SE, most Android phones) the old 5% offset left the dots touching
 * the label. This keeps the gap seen on the largest ring (172pt, where the
 * result is the old 9pt) at every size down to the 132pt minimum.
 */
export function gridEllipsisBottom(size: number, os: string = 'ios'): number {
  // Android's Roboto label sits about 4pt lower than iOS's, so on a 360dp
  // phone the dots touched it; drop them by the same amount there.
  const androidDrop = os === 'android' ? 4 : 0;
  return Math.max(0, Math.round(size * 0.17 - 20.6) - androidDrop);
}

const styles = StyleSheet.create({
  gridOuter: {
    borderColor: colors.ring,
  },
  heroOuter: {
    backgroundColor: '#242424',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  heroWell: {
    position: 'absolute',
    top: 26,
    left: 26,
    right: 26,
    bottom: 26,
    borderRadius: 999,
    backgroundColor: '#17100A',
  },
  embeddedEllipsis: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  overRangeClip: {
    position: 'absolute',
    overflow: 'hidden',
  },
});
