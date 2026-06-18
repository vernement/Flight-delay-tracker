export async function resolveCallableUserSession({ firebaseEnabled, auth, signInAnonymouslyFn }) {
  if (!firebaseEnabled) {
    return null;
  }

  if (!auth) {
    throw new Error('Firebase auth unavailable.');
  }

  if (auth.currentUser) {
    return auth.currentUser;
  }

  const credential = await signInAnonymouslyFn(auth);
  return credential?.user ?? null;
}

export function mapFirebaseActionError(error, fallbackMessage) {
  const code = String(error?.code ?? '').toLowerCase();

  if (code.includes('unauthenticated')) {
    return 'Secure session still initializing. Retry in a few seconds.';
  }

  if (code.includes('internal')) {
    return 'Live tracking backend is still waking up. Retry in a few seconds.';
  }

  return error?.message || fallbackMessage;
}
