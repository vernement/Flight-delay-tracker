import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

async function readJson(path) {
  const raw = await readFile(path, 'utf8');
  return JSON.parse(raw);
}

test('firebase deployment config targets hosting, firestore, and root-based functions packaging', async () => {
  const firebaseConfig = await readJson('firebase.json');

  assert.equal(firebaseConfig.hosting.public, 'dist');
  assert.deepEqual(firebaseConfig.hosting.rewrites, [{ source: '**', destination: '/index.html' }]);
  assert.equal(firebaseConfig.firestore.rules, 'firestore.rules');
  assert.equal(firebaseConfig.firestore.indexes, 'firestore.indexes.json');
  assert.equal(firebaseConfig.functions.source, '.');
});

test('package metadata supports Firebase Functions deployment from the repository root', async () => {
  const packageJson = await readJson('package.json');

  assert.equal(packageJson.main, 'functions/index.js');
  assert.equal(packageJson.engines.node, '22');
});

test('firestore rules require authentication and namespace tracked flights under flightDelay', async () => {
  const firestoreRules = await readFile('firestore.rules', 'utf8');

  assert.match(firestoreRules, /match \/flightDelay\/\{appId\}/);
  assert.match(firestoreRules, /request\.auth != null/);
  assert.match(firestoreRules, /match \/tracked_flights\/\{trackedFlightId\}/);
});
