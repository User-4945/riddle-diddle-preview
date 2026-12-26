import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readGuestSolved, withPoints, mergeSolved, totalPoints, currentStreak, bestStreak, defaultDisplayName, pointsFor, matchAnswer, editDistance } from './progress.js';

const fakeStorage = (obj) => ({ get length() { return Object.keys(obj).length; }, key: (i) => Object.keys(obj)[i], getItem: (k) => obj[k] });

test('guest progress is read from existing solved-<date> keys and ignores other keys', () => {
  const g = readGuestSolved(fakeStorage({ 'solved-2026-12-25': '7', theme: 'dark', 'solved-bad': '1', 'solved-2026-12-26': 'x' }));
  assert.deepEqual(g, { '2026-12-25': { id: 7, pts: null } });
});
test('guest days get points from riddle difficulty', () => {
  assert.deepEqual(withPoints({ '2026-12-25': { id: 7, pts: null } }, { 7: 'hard' }), { '2026-12-25': { id: 7, pts: 30 } });
  assert.equal(pointsFor('whatever'), 10);
});
test('merge: server entries win; totals and streaks', () => {
  const m = mergeSolved({ '2026-12-25': { id: 1, pts: 10 } }, { '2026-12-25': { id: 2, pts: 30 }, '2026-12-24': { id: 3, pts: 20 } });
  assert.equal(m['2026-12-25'].id, 1);
  assert.equal(totalPoints(m), 30);
  assert.equal(currentStreak(m, '2026-12-25'), 2);
  assert.equal(currentStreak(m, '2026-12-26'), 2);   // today still open
  assert.equal(currentStreak(m, '2026-12-27'), 0);   // missed a day
  assert.equal(bestStreak({ a: 0, '2026-01-01': {}, '2026-01-02': {}, '2026-01-05': {} }), 2);
});
test('display name fallback is safe and short', () => {
  assert.equal(defaultDisplayName('averyveryverylongemailaddress@x.com').length, 20);
  assert.equal(defaultDisplayName('<b>x</b>@y.com'), 'bxb');
  assert.equal(defaultDisplayName(''), 'player');
});

test('answers: exact, case, punctuation and articles', () => {
  assert.equal(matchAnswer('The Piano!', 'a piano'), 'exact');
  assert.equal(matchAnswer('  ECHO ', 'echo'), 'exact');
});
test('answers: small typos are accepted for longer answers', () => {
  assert.equal(matchAnswer('peano', 'piano'), 'typo');        // 5 letters, 1 edit
  assert.equal(matchAnswer('elefant', 'elephant'), 'typo');   // 8 letters, 2 edits
  assert.equal(matchAnswer('refrigarator', 'refrigerator'), 'typo');
  assert.equal(matchAnswer('keybord', 'keyboard'), 'typo');
  assert.equal(matchAnswer('castle', 'cattle'), 'typo');      // a different real word: the page asks which one was meant
});
test('answers: short answers must be exact, and different words are rejected', () => {
  assert.equal(matchAnswer('bat', 'cat'), null);
  assert.equal(matchAnswer('sun', 'son'), null);
  assert.equal(matchAnswer('shadow', 'window'), null);
  assert.equal(matchAnswer('', 'piano'), null);
  assert.equal(matchAnswer('piano', ''), null);
});
test('answers: the answer inside a short sentence counts, but only as whole words', () => {
  assert.equal(matchAnswer('I think it is a clock', 'a clock'), 'close');
  assert.equal(matchAnswer('maybe the shadow', 'shadow'), 'close');
  assert.equal(matchAnswer('pianos are loud and big and heavy and old', 'piano'), null);
  assert.equal(matchAnswer('shadows', 'shadow'), 'typo');
  assert.equal(matchAnswer('a hat in the clockwork', 'clock'), null);
});
test('edit distance', () => {
  assert.equal(editDistance('kitten', 'sitting'), 3);
  assert.equal(editDistance('', 'abc'), 3);
});
