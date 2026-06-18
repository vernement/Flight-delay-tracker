import assert from 'node:assert/strict';
import test from 'node:test';

import { mapFirebaseActionError, resolveCallableUserSession } from '../../src/lib/firebaseLiveSupport.js';

test('resolveCallableUserSession returns null when Firebase is disabled', async () => {
  const user = await resolveCallableUserSession({
    firebaseEnabled: false,
    auth: null,
    signInAnonymouslyFn: async () => {
      throw new Error('should not run');
    },
  });

  assert.equal(user, null);
});

test('resolveCallableUserSession reuses the current Firebase user when available', async () => {
  let tokenCalls = 0;
  const currentUser = {
    uid: 'user-1',
    async getIdToken() {
      tokenCalls += 1;
      return 'token';
    },
  };
  const user = await resolveCallableUserSession({
    firebaseEnabled: true,
    auth: { currentUser },
    signInAnonymouslyFn: async () => {
      throw new Error('should not run');
    },
  });

  assert.equal(tokenCalls, 1);
  assert.equal(user, currentUser);
});

test('resolveCallableUserSession signs in anonymously when no current Firebase user exists', async () => {
  let tokenCalls = 0;
  const createdUser = {
    uid: 'user-2',
    async getIdToken() {
      tokenCalls += 1;
      return 'token';
    },
  };
  let callCount = 0;
  const user = await resolveCallableUserSession({
    firebaseEnabled: true,
    auth: { currentUser: null },
    signInAnonymouslyFn: async () => {
      callCount += 1;
      return { user: createdUser };
    },
  });

  assert.equal(callCount, 1);
  assert.equal(tokenCalls, 1);
  assert.equal(user, createdUser);
});

test('mapFirebaseActionError replaces raw internal and unauthenticated codes with actionable copy', () => {
  assert.equal(
    mapFirebaseActionError({ code: 'functions/internal', message: 'internal' }, 'fallback'),
    'Live tracking backend is still waking up. Retry in a few seconds.',
  );
  assert.equal(
    mapFirebaseActionError({ code: 'functions/unauthenticated', message: 'unauthenticated' }, 'fallback'),
    'Secure session still initializing. Retry in a few seconds.',
  );
  assert.equal(
    mapFirebaseActionError({ message: 'Custom failure' }, 'fallback'),
    'Custom failure',
  );
});
