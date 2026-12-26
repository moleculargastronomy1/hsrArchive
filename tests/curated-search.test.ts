import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { encodeCompactSearchIndex, decodeCompactSearchIndex } from '../src/lib/curated-search.ts';
import { slimChapterPayload } from '../src/lib/slim-chapter.ts';
import { isDialogueRows } from '../src/lib/dialogue.ts';
import { isWikiReading, readingRows } from '../src/lib/wiki-reading.ts';

test('compact curated search round-trips full corpus identically with exact hash', () => {
  const rawBytes = fs.readFileSync('public/content/search-index.json');
  const sha256 = createHash('sha256').update(rawBytes).digest('hex');
  const corpus = JSON.parse(rawBytes.toString('utf8'));
  const encoded = encodeCompactSearchIndex(corpus, sha256);
  const encodedJson = JSON.stringify(encoded);
  const encodedBytes = Buffer.byteLength(encodedJson, 'utf8');
  const ratio = ((encodedBytes / rawBytes.length) * 100).toFixed(1);
  assert.ok(
    encodedBytes < rawBytes.length * 0.35,
    `Expected compact search index < 35% of raw (${rawBytes.length} bytes), got ${encodedBytes} bytes (${ratio}%)`,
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

test('slimChapterPayload preserves display contract and cuts chapter size over 50%', () => {
  const rawBytes = fs.readFileSync('public/content/amphoreus-records--journey.json');
  const data = JSON.parse(rawBytes.toString('utf8'));
  const slim = slimChapterPayload(data, (source) =>
    createHash('sha256').update(source).digest('hex').slice(0, 16),
  );
  const slimBytes = Buffer.byteLength(JSON.stringify(slim), 'utf8');
  assert.equal(slim.schema, 'hsr-dialogue.v1');
  assert.ok(isDialogueRows(slim.rows));
  assert.ok(slim.wikiReading && isWikiReading(slim.wikiReading, slim.rows));
  assert.equal(
    readingRows(slim.rows, slim.wikiReading).length,
    readingRows(data.rows, data.wikiReading).length,
  );
  assert.ok(
    slimBytes < rawBytes.length * 0.5,
    `Expected slim chapter < 50% of raw (${rawBytes.length} bytes), got ${slimBytes} bytes`,
  );
});
