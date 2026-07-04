/**
 * Security regression tests for the SVG / upload XSS fix (H3). Run with `npm test`
 * (tsx --test). These cover the pure decisions the server and UI delegate to.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSvg, svgDataUri } from './svg';
import { isInlineSafeMime, isBlockedFilename } from './upload-safety';

test('sanitizeSvg strips scripts, event handlers (quoted + unquoted) and javascript: refs', () => {
  const hostile =
    '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">' +
    '<script>alert(2)</script>' +
    '<rect onclick=alert(3) />' +
    '<a href="javascript:alert(4)">x</a>' +
    '<image href="https://evil.example/x.png" />' +
    '</svg>';
  const out = sanitizeSvg(hostile);
  assert.ok(out.startsWith('<svg'), 'keeps the svg shell');
  assert.doesNotMatch(out, /<script/i, 'no <script>');
  assert.doesNotMatch(out, /onload/i, 'no quoted handler');
  assert.doesNotMatch(out, /onclick/i, 'no unquoted handler');
  assert.doesNotMatch(out, /javascript:/i, 'no javascript: uri');
  assert.doesNotMatch(out, /evil\.example/i, 'no external ref');
});

test('sanitizeSvg returns empty string when there is no <svg>', () => {
  assert.equal(sanitizeSvg('<html><script>alert(1)</script></html>'), '');
  assert.equal(sanitizeSvg('not svg at all'), '');
});

test('svgDataUri yields an image data: URI (rendered as <img>, never executes scripts)', () => {
  const uri = svgDataUri('<svg onload="alert(1)"></svg>');
  assert.ok(uri.startsWith('data:image/svg+xml,'), 'is an svg data URI');
  // The payload is percent-encoded, so it cannot break out into executable markup.
  assert.doesNotMatch(uri.slice('data:image/svg+xml,'.length), /[<>"]/);
});

test('isInlineSafeMime: only passive raster images and PDFs may be served inline', () => {
  for (const m of ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf']) {
    assert.equal(isInlineSafeMime(m), true, `${m} inline-safe`);
  }
  for (const m of ['image/svg+xml', 'text/html', 'application/xhtml+xml', 'text/xml', '']) {
    assert.equal(isInlineSafeMime(m), false, `${m} must NOT be inline`);
  }
});

test('isBlockedFilename: svg/html are always blocked, regardless of the admin list', () => {
  assert.equal(isBlockedFilename('logo.svg', []), true);
  assert.equal(isBlockedFilename('page.html', []), true);
  assert.equal(isBlockedFilename('x.htm', []), true);
  assert.equal(isBlockedFilename('x.svgz', []), true);
  // Normal files still pass…
  assert.equal(isBlockedFilename('photo.png', []), false);
  assert.equal(isBlockedFilename('notes.txt', []), false);
  // …and the admin's configured list is still honored.
  assert.equal(isBlockedFilename('macro.docm', ['docm']), true);
});
