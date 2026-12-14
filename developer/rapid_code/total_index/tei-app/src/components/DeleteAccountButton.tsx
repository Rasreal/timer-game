import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { deleteMyAccount } from '../lib/account';
import { useStore } from '../store';
import { colors } from '../theme';

/**
 * "Delete Account" at the foot of Profile (App Store guideline 5.1.1(v)),
 * with an in-app confirmation like "Delete this session".
 */
export function DeleteAccountButton({ paid }: { paid: boolean }) {
  const { showToast } = useStore();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setDeleting(true);
    setError(null);
    const message = await deleteMyAccount();
    setDeleting(false);
    if (message) {
      setError(message);
      return;
    }
    // Signing out sends AuthGate back to the launch screen.
    setConfirming(false);
    showToast('Your account has been deleted.');
  }

  return (
    <>
      <Pressable
        onPress={() => {
          setError(null);
          setConfirming(true);
        }}
        accessibilityRole="button"
        accessibilityLabel="Delete account"
        hitSlop={8}
        style={styles.link}
      >
        <Text style={styles.linkText}>Delete Account</Text>
      </Pressable>

      <Modal
        visible={confirming}
        transparent
        animationType="fade"
        onRequestClose={() => !deleting && setConfirming(false)}
      >
        <View style={styles.scrim}>
          <View style={styles.card}>
            <Text style={styles.title}>Delete your account?</Text>
            <Text style={styles.body}>
              This permanently deletes your TEI account and everything saved in
              it: your sessions, notes and plans.
            </Text>
            <Text style={styles.body}>
              {paid
                ? 'Your TEI subscription is cancelled immediately, so you will not be charged again.'
                : 'Any active TEI subscription is cancelled immediately, so no further charges are made.'}
            </Text>
            <Text style={[styles.body, styles.strong]}>This cannot be undone.</Text>
            {error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <Pressable
                onPress={() => setConfirming(false)}
                disabled={deleting}
                accessibilityRole="button"
                accessibilityLabel="Cancel, keep my account"
                style={styles.btn}
              >
                <Text style={styles.btnText}>CANCEL</Text>
              </Pressable>
              <Pressable
                onPress={() => void remove()}
                disabled={deleting}
                accessibilityRole="button"
                accessibilityLabel="Confirm delete account"
                style={[styles.btn, { borderColor: colors.red }]}
              >
                <Text style={[styles.btnText, { color: colors.red }]}>
                  {deleting ? 'DELETING…' : 'DELETE'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  link: { marginTop: 18, alignSelf: 'flex-start' },
  linkText: { color: '#8A8A8A', fontSize: 15, textDecorationLine: 'underline' },
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    width: '100%',
    backgroundColor: colors.surface2,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#3A3A3A',
    padding: 22,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  body: { color: '#D0D0D0', fontSize: 16, lineHeight: 22, marginTop: 10 },
  strong: { color: colors.text, fontWeight: '700' },
  error: { color: '#FF6B6B', fontSize: 14, marginTop: 10 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 22 },
  btn: {
    paddingVertical: 11,
    paddingHorizontal: 22,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#4A4A4A',
  },
  btnText: { color: colors.textDim, fontSize: 16, fontWeight: '700' },
});
