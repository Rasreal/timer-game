import { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from '../src/components/KeyboardAware';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandLockup, OutlineButton } from '../src/components/Chrome';
import { EyeIcon } from '../src/components/Icons';
import { useAuth } from '../src/auth';
import { supabase } from '../src/lib/supabase';
import { PASSWORD_MIN_LENGTH, passwordRules } from '../src/lib/password';
import { colors, useAccent } from '../src/theme';
import { StatusBarScrim } from '../src/components/StatusBarScrim';

type RecoveryState = 'checking' | 'choose' | 'ready' | 'invalid';

type RecoveryParams = ReturnType<typeof parseRecoveryParams>;

/** Matches `scheme` in app.json; the reset route inside the native app. */
const APP_RESET_URL = 'tei://reset-password';

/** Completes the password-recovery session created by Supabase's email link. */
export default function ResetPassword() {
  const accent = useAccent();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const url = Linking.useURL();
  const { completePasswordReset } = useAuth();
  const [recoveryState, setRecoveryState] = useState<RecoveryState>('checking');
  const [linkError, setLinkError] = useState<string | null>(null);
  // Held while a phone's browser asks whether to open the link in the app,
  // so "Continue in browser" can verify it afterwards.
  const [pending, setPending] = useState<{ params: RecoveryParams; appUrl: string } | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [complete, setComplete] = useState(false);

  // The route's own query is the reliable source for the link. Linking's URL
  // misses a link that arrives while the app is already running (the event
  // fires before this screen mounts), and getInitialURL() keeps returning the
  // link that first launched the app — an already-spent token on a later visit.
  const search = useLocalSearchParams<{
    token_hash?: string;
    type?: string;
    code?: string;
    error?: string;
    error_description?: string;
  }>();
  const params = recoveryParamsFor(search, url);
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    let active = true;

    async function restoreRecoverySession() {
      if (params.error) {
        if (active) {
          setRecoveryState('invalid');
          setLinkError(params.error);
        }
        return;
      }

      if (!credentialKey(params)) {
        if (active) {
          setRecoveryState('invalid');
          setLinkError('This password-reset link is missing or has expired.');
        }
        return;
      }

      // On a phone the user may have the app installed. Verifying here would
      // spend the one-time link, so ask first and leave it untouched.
      if (Platform.OS === 'web' && isMobileBrowser()) {
        if (active) {
          setPending({ params, appUrl: appResetUrlFor(params, url) });
          setRecoveryState('choose');
        }
        return;
      }

      const ok = await startRecoverySession(params);
      if (active) applyResult(ok);
    }

    void restoreRecoverySession();
    return () => {
      active = false;
    };
    // paramsKey stands in for params, which is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey]);

  function applyResult(ok: boolean) {
    if (!ok) {
      setRecoveryState('invalid');
      setLinkError('This password-reset link is invalid or has expired. Request a new link.');
      return;
    }
    setRecoveryState('ready');
  }

  async function continueInBrowser() {
    if (!pending) return;
    setRecoveryState('checking');
    applyResult(await startRecoverySession(pending.params));
  }

  // No name or email here: the reset link carries neither.
  const rules = passwordRules(password);
  const passwordOk = rules.every((r) => r.ok);
  const passwordsMatch = password === confirmPassword;
  const canSubmit = recoveryState === 'ready' && passwordOk && passwordsMatch && !busy;

  async function savePassword() {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);

    const message = await completePasswordReset(password);
    setBusy(false);
    if (message) {
      setError(message);
      return;
    }
    setComplete(true);
  }

  return (
    <View style={styles.root}>
      <KeyboardAwareScrollView
        // Keep the password rules under the field in view while typing.
        extraGap={120}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 16,
            paddingBottom: Math.max(insets.bottom, 20) + 20,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <BrandLockup />
        <View style={styles.body}>
          <Text style={styles.title}>Choose a new{`\n`}password</Text>

          {recoveryState === 'checking' && (
            <View style={styles.loading}>
              <ActivityIndicator color={accent} />
              <Text style={styles.description}>Checking your reset link…</Text>
            </View>
          )}

          {recoveryState === 'choose' && pending && (
            <>
              <Text style={styles.description}>
                Have the TEI app on this phone? Open the link there, or reset your
                password here in the browser.
              </Text>
              <OutlineButton
                title="OPEN IN THE TEI APP"
                onPress={() => void Linking.openURL(pending.appUrl)}
                style={styles.cta}
              />
              <OutlineButton
                title="CONTINUE IN BROWSER"
                onPress={() => void continueInBrowser()}
                style={styles.secondaryCta}
              />
            </>
          )}

          {recoveryState === 'invalid' && (
            <>
              <Text style={styles.error}>{linkError}</Text>
              <OutlineButton
                title="REQUEST A NEW LINK"
                onPress={() => router.replace('/forgot-password' as never)}
                style={styles.cta}
              />
            </>
          )}

          {recoveryState === 'ready' && !complete && (
            <>
              <Text style={styles.description}>
                Use at least {PASSWORD_MIN_LENGTH} characters, with upper and lower case letters, a
                number and a symbol.
              </Text>
              <PasswordField
                value={password}
                onChange={setPassword}
                visible={showPassword}
                onToggle={() => setShowPassword((value) => !value)}
                placeholder="New password"
              />
              <PasswordField
                value={confirmPassword}
                onChange={setConfirmPassword}
                visible={showPassword}
                onToggle={() => setShowPassword((value) => !value)}
                placeholder="Confirm new password"
                onSubmitEditing={savePassword}
              />
              <View style={styles.rules}>
                {rules.map((r) => (
                  <Rule key={r.key} ok={r.ok}>
                    {r.label}
                  </Rule>
                ))}
                {confirmPassword.length > 0 && (
                  <Rule ok={passwordsMatch}>Passwords match</Rule>
                )}
              </View>
              <OutlineButton
                title={busy ? 'SAVING…' : 'SAVE NEW PASSWORD'}
                onPress={savePassword}
                disabled={!canSubmit}
                fontSize={16}
                style={styles.cta}
              />
              {error && <Text style={styles.error}>{error}</Text>}
            </>
          )}

          {complete && (
            <>
              <Text style={styles.success}>Your password has been updated. Log in to continue.</Text>
              <OutlineButton
                title="GO TO LOG IN"
                onPress={() => router.replace('/login')}
                style={styles.cta}
              />
            </>
          )}
        </View>
      </KeyboardAwareScrollView>
      <StatusBarScrim color={colors.bg} />
    </View>
  );
}

function PasswordField({
  value,
  onChange,
  visible,
  onToggle,
  placeholder,
  onSubmitEditing,
}: {
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  placeholder: string;
  onSubmitEditing?: () => void;
}) {
  const accent = useAccent();
  return (
    <View style={styles.passwordField}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#8A8A8A"
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoComplete="new-password"
        onSubmitEditing={onSubmitEditing}
        selectionColor={accent}
        style={styles.field}
      />
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        hitSlop={10}
        style={styles.eye}
      >
        <EyeIcon crossed={!visible} />
      </Pressable>
    </View>
  );
}

function Rule({ ok, children }: { ok: boolean; children: string }) {
  return <Text style={[styles.rule, { color: ok ? colors.success : '#A8A8A8' }]}>○ {children}</Text>;
}

/**
 * One verification per link. The token is single-use, so a second call for
 * the same link — a re-render, a remount, the URL arriving twice — would fail
 * and replace a working form with "expired". Later calls share the first one.
 */
const attempts = new Map<string, Promise<boolean>>();

/** For tests: forget earlier verifications. */
export function forgetRecoveryAttempts() {
  attempts.clear();
}

function credentialKey(params: RecoveryParams): string | null {
  if (params.tokenHash) return `hash:${params.tokenHash}`;
  if (params.code) return `code:${params.code}`;
  if (params.accessToken && params.refreshToken) return `tokens:${params.accessToken}`;
  return null;
}

/**
 * Signs in with whichever credential the link carries: a `token_hash` from
 * the TEI email template, a PKCE `code`, or implicit-flow hash tokens.
 */
function startRecoverySession(params: RecoveryParams): Promise<boolean> {
  const key = credentialKey(params);
  if (!key) return Promise.resolve(false);
  let attempt = attempts.get(key);
  if (!attempt) {
    attempt = verifyRecovery(params);
    attempts.set(key, attempt);
  }
  return attempt;
}

async function verifyRecovery(params: RecoveryParams): Promise<boolean> {
  const result = params.tokenHash
    ? await supabase.auth.verifyOtp({ token_hash: params.tokenHash, type: 'recovery' })
    : params.code
      ? await supabase.auth.exchangeCodeForSession(params.code)
      : params.accessToken && params.refreshToken
        ? await supabase.auth.setSession({
            access_token: params.accessToken,
            refresh_token: params.refreshToken,
          })
        : { error: { message: 'missing credentials' } };
  return !result.error;
}

/**
 * The link's credentials: the route's query parameters first, then the URL —
 * only for what a query cannot carry (implicit-flow tokens in the fragment)
 * and only when that URL is a reset link at all.
 */
export function recoveryParamsFor(
  search: Record<string, string | string[] | undefined>,
  url: string | null,
): RecoveryParams {
  const one = (k: string) => {
    const v = search[k];
    return (Array.isArray(v) ? v[0] : v) ?? null;
  };
  const error = one('error_description') ?? one('error');
  const fromRoute: RecoveryParams = {
    tokenHash: one('type') === 'recovery' ? one('token_hash') : null,
    code: one('code'),
    accessToken: null,
    refreshToken: null,
    error: error ? error.replace(/\+/g, ' ') : null,
  };
  if (fromRoute.error || fromRoute.tokenHash || fromRoute.code) return fromRoute;
  if (url && /reset-password/.test(url)) return parseRecoveryParams(url);
  return fromRoute;
}

/** The app link for "Open in the TEI app", rebuilt if the URL is unknown. */
function appResetUrlFor(params: RecoveryParams, url: string | null): string {
  if (url && /reset-password/.test(url)) return toAppResetUrl(url);
  if (params.tokenHash) {
    return `${APP_RESET_URL}?token_hash=${encodeURIComponent(params.tokenHash)}&type=recovery`;
  }
  if (params.code) return `${APP_RESET_URL}?code=${encodeURIComponent(params.code)}`;
  return APP_RESET_URL;
}

/** iPhone, iPad (including iPadOS's desktop user agent) or Android browser. */
function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/** The same link, re-pointed at the app: query and fragment carried over. */
export function toAppResetUrl(url: string): string {
  return APP_RESET_URL + url.replace(/^[^?#]*/, '');
}

/**
 * Reads the TEI template's `token_hash`, Supabase's PKCE query parameter, or
 * implicit-flow hash tokens.
 */
export function parseRecoveryParams(url: string): {
  tokenHash: string | null;
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  error: string | null;
} {
  const query = url.split('?')[1]?.split('#')[0] ?? '';
  const fragment = url.split('#')[1] ?? '';
  const params = new URLSearchParams(`${query}&${fragment}`);
  const error = params.get('error_description') ?? params.get('error');

  return {
    tokenHash: params.get('type') === 'recovery' ? params.get('token_hash') : null,
    code: params.get('code'),
    accessToken: params.get('access_token'),
    refreshToken: params.get('refresh_token'),
    // URLSearchParams has already percent-decoded this value. Decoding again
    // would throw for a legitimate error message containing a literal "%".
    error: error ? error.replace(/\+/g, ' ') : null,
  };
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, paddingHorizontal: 22 },
  body: { flex: 1, justifyContent: 'center', paddingBottom: 42 },
  title: {
    color: colors.text,
    fontSize: 40,
    fontWeight: '500',
    letterSpacing: -1,
    lineHeight: 42,
  },
  description: { color: colors.textDim, fontSize: 16, lineHeight: 23, marginTop: 18, marginBottom: 22 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  passwordField: { position: 'relative', marginTop: 12 },
  field: {
    backgroundColor: '#2C2C2C',
    color: colors.text,
    fontSize: 17,
    paddingVertical: 18,
    paddingHorizontal: 16,
    paddingRight: 50,
  },
  eye: { position: 'absolute', right: 16, top: 17 },
  rules: { marginTop: 12 },
  rule: { fontSize: 14, marginBottom: 3 },
  cta: { alignSelf: 'flex-start', marginTop: 22, paddingHorizontal: 18 },
  secondaryCta: { alignSelf: 'flex-start', marginTop: 12, paddingHorizontal: 18 },
  success: { color: colors.success, fontSize: 16, lineHeight: 23, marginTop: 20 },
  error: { color: colors.red, fontSize: 14, lineHeight: 20, marginTop: 18 },
});
