import { StyleSheet, Text, View } from 'react-native';
import { openLegalPage, type LegalPage } from '../lib/legal';

const LINKS: { page: LegalPage; label: string }[] = [
  { page: 'privacy', label: 'Privacy Policy' },
  { page: 'terms', label: 'Terms of Service' },
  { page: 'support', label: 'Support' },
];

/** "Privacy Policy · Terms of Service · Support", each opening the Rhino Athletics page. */
export function LegalLinks({ color = '#8A8A8A', center = false }: { color?: string; center?: boolean }) {
  return (
    <View style={[styles.row, center && styles.center]}>
      {LINKS.map(({ page, label }, i) => (
        <Text key={page} style={[styles.text, { color }]}>
          {i > 0 && <Text>{'  ·  '}</Text>}
          <Text
            onPress={() => openLegalPage(page)}
            accessibilityRole="link"
            accessibilityLabel={label}
            style={styles.link}
          >
            {label}
          </Text>
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 22 },
  center: { justifyContent: 'center' },
  text: { fontSize: 14, lineHeight: 22 },
  link: { textDecorationLine: 'underline' },
});
