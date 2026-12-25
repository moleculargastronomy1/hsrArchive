import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { encodeCompactSearchIndex, decodeCompactSearchIndex } from '../src/lib/curated-search.ts';

test('compact curated search round-trips full corpus identically with exact hash', () => {
  const rawBytes = fs.readFileSync('public/content/search-index.json');
  const sha256 = createHash('sha256').update(rawBytes).digest('hex');
  const corpus = JSON.parse(rawBytes.toString('utf8'));
  const encoded = encodeCompactSearchIndex(corpus, sha256);
  const encodedJson = JSON.stringify(encoded);
  const encodedBytes = Buffer.byteLength(encodedJson, 'utf8');
  assert.ok(
    encodedBytes < rawBytes.length * 0.35 && encodedBytes < 16_000_000,
    `Expected compact search index < 35% of raw (${rawBytes.length} bytes) and < 16 MB, got ${encodedBytes} bytes`,
  );

  const decoded = decodeCompactSearchIndex(JSON.parse(encodedJson));
  assert.equal(decoded.sha256, sha256);
  assert.equal(decoded.rows.length, corpus.rows.length);

  for (let i = 0; i < corpus.rows.length; i++) {
    const expected = corpus.rows[i];
    const actual = decoded.rows[i];
    assert.equal(actual.id, expected.id);
    assert.equal(actual.entryId, expected.entryId);
    assert.equal(actual.chapterId, expected.chapterId);
    assert.equal(actual.mission, expected.mission);
    assert.equal(actual.bwikiMission, expected.bwikiMission);
    assert.equal(actual.scene, expected.scene);
    assert.equal(actual.speaker, expected.speaker);
    assert.equal(actual.type, expected.type);
    assert.equal(actual.text, expected.text);
    assert.equal(actual.displayTitle, expected.displayTitle);
  }
});
