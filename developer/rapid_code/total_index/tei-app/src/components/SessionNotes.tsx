import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { DeleteSessionButton } from './DeleteSessionButton';
import { NOTES_LIMITS, hasNotes, type SessionNotes } from '../lib/notes';
import { updateSessionNotes } from '../lib/sessions';
import { useStore } from '../store';
import { colors, useAccent } from '../theme';

/**
 * The NOTES pop-up (Ken's Dec 2026 edits).
 *
 * `new`: shown when SAVE is tapped on a fresh session. "Save with NOTES"
 * saves the session with them; "SAVE this Session without Notes" saves it
 * bare; ✕ or the back button saves nothing.
 *
 * `edit`: opened from "Review Session Notes" on a saved session, to read or
 * change its notes. Clearing both fields removes them.
 */
export function SessionNotesSheet({
  visible,
  mode,
  initial,
  onSave,
  onSkip,
  onClose,
}: {
  visible: boolean;
  mode: 'new' | 'edit';
  initial?: { title?: string | null; notes?: string | null } | null;
  /** Resolves to an error message, or null once saved. */
  onSave: (notes: SessionNotes) => Promise<string | null>;
  /** Save the session without notes (`new` only). */
  onSkip?: () => Promise<string | null>;
  onClose: () => void;
}) {
  const accent = useAccent();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Each opening starts from the saved notes (or blank for a new session).
  useEffect(() => {
    if (!visible) return;
    setTitle(initial?.title ?? '');
    setNotes(initial?.notes ?? '');
    setError(null);
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const typed = hasNotes({ title, notes });
  // A new session needs something typed to "Save with NOTES" (the link saves
  // without). An existing one may be cleared, but only once it changed.
  const changed =
    (initial?.title ?? '') !== title || (initial?.notes ?? '') !== notes;
  const canSave = !busy && (mode === 'new' ? typed : changed);

  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    const message = await action();
    setBusy(false);
    if (message) setError(message);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.scrim}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
        />
        <View style={styles.card}>
          <Pressable
            onPress={onClose}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Close notes"
            hitSlop={14}
            style={styles.close}
          >
            <Text style={[styles.closeText, { color: accent }]}>✕</Text>
          </Pressable>

          <Text style={[styles.title, { color: accent }]}>
            NOTES <Text style={styles.optional}>(optional)</Text>
          </Text>
          <Text style={styles.prompt}>
            {mode === 'new'
              ? 'Would you like to add any Notes to this Training Session record?'
              : 'Your Notes for this Training Session record.'}
          </Text>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="TITLE for These Notes (optional)"
            placeholderTextColor="#777"
            maxLength={NOTES_LIMITS.title}
            editable={!busy}
            returnKeyType="next"
            accessibilityLabel="Notes title"
            style={styles.input}
          />
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Enter NOTES Here (optional)"
            placeholderTextColor="#777"
            maxLength={NOTES_LIMITS.notes}
            editable={!busy}
            multiline
            textAlignVertical="top"
            accessibilityLabel="Notes"
            style={[styles.input, styles.notes]}
          />

          {error && <Text style={styles.error}>{error}</Text>}

          <Pressable
            onPress={() => void run(() => onSave({ title: title || null, notes: notes || null }))}
            disabled={!canSave}
            accessibilityRole="button"
            accessibilityLabel={mode === 'new' ? 'Save with notes' : 'Save notes'}
            accessibilityState={{ disabled: !canSave }}
            style={({ pressed }) => [
              styles.primary,
              { borderColor: accent, opacity: canSave ? (pressed ? 0.7 : 1) : 0.4 },
            ]}
          >
            <Text style={[styles.primaryText, { color: accent }]}>
              {busy ? 'Saving…' : mode === 'new' ? 'Save with NOTES' : 'Save NOTES'}
            </Text>
          </Pressable>

          {mode === 'new' && onSkip && (
            <Pressable
              onPress={() => void run(onSkip)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Save this session without notes"
              hitSlop={8}
              style={styles.skip}
            >
              <Text style={styles.skipText}>
                <Text style={styles.skipBold}>SAVE</Text> this Session without Notes →
              </Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * The bottom row of a saved session opened for editing: "Review Session
 * Notes" on the left, "Delete this Session" on the right.
 */
export function EditSessionLinks({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const accent = useAccent();
  const { session, showToast } = useStore();
  const editing = session.editing;
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<SessionNotes>({
    title: editing?.notesTitle ?? null,
    notes: editing?.notes ?? null,
  });

  return (
    <View style={styles.linkRow}>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Review session notes"
        hitSlop={8}
        style={styles.linkHit}
      >
        <Text style={[styles.link, { color: accent }]}>
          Review Session Notes
        </Text>
      </Pressable>
      <DeleteSessionButton id={id} onDeleted={onDeleted} inline />

      <SessionNotesSheet
        visible={open}
        mode="edit"
        initial={saved}
        onClose={() => setOpen(false)}
        onSave={async (next) => {
          const { data, error } = await updateSessionNotes(id, next);
          if (error) return `Could not save notes: ${error}`;
          setSaved({ title: data?.notes_title ?? null, notes: data?.notes ?? null });
          setOpen(false);
          showToast('Notes saved.');
          return null;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  card: {
    backgroundColor: '#222222',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#3A3A3A',
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 18,
  },
  close: { position: 'absolute', top: 10, right: 14, zIndex: 1 },
  closeText: { fontSize: 22, fontWeight: '300' },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  optional: { fontSize: 14, fontWeight: '500' },
  prompt: { color: '#E2E2E2', fontSize: 15, lineHeight: 21, marginTop: 6, paddingRight: 20 },
  input: {
    backgroundColor: '#FFFFFF',
    color: '#111',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 15,
    marginTop: 12,
  },
  notes: { height: 170 },
  error: { color: '#FF6B6B', fontSize: 14, marginTop: 10 },
  primary: {
    alignSelf: 'flex-end',
    borderWidth: 1.5,
    borderRadius: 9,
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  primaryText: { fontSize: 16, fontWeight: '700' },
  skip: { alignSelf: 'flex-end', marginTop: 14 },
  skipText: { color: colors.textDim, fontSize: 14, textDecorationLine: 'underline' },
  skipBold: { fontWeight: '800' },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingHorizontal: 4,
  },
  linkHit: {},
  link: { fontSize: 15, textDecorationLine: 'underline' },
});
