import test from 'node:test';
import assert from 'node:assert/strict';
import { pdfLinksNewTab, isPdf } from '../../src/integrations/pdf-new-tab.mjs';

test('isPdf: path ending in .pdf, query and hash ignored', () => {
  assert.ok(isPdf('/uploads/a.pdf'));
  assert.ok(isPdf('/uploads/A.PDF?x=1#page=2'));
  assert.ok(!isPdf('/vysledky/'));
  assert.ok(!isPdf('/uploads/pdf/'));
});

test('PDF links get target and rel, others stay', () => {
  assert.equal(pdfLinksNewTab('<a href="/u/a.pdf">x</a>'), '<a href="/u/a.pdf" target="_blank" rel="noopener">x</a>');
  assert.equal(pdfLinksNewTab('<a class="btn" href=\'/p.pdf\' rel="nofollow">x</a>'), '<a class="btn" href=\'/p.pdf\' rel="nofollow noopener" target="_blank">x</a>');
  assert.equal(pdfLinksNewTab('<a href="/a.pdf" target="_self">x</a>'), '<a href="/a.pdf" target="_self">x</a>');
  assert.equal(pdfLinksNewTab('<a href="/novinky/">x</a>'), '<a href="/novinky/">x</a>');
  assert.equal(pdfLinksNewTab('<abbr title="a.pdf">x</abbr>'), '<abbr title="a.pdf">x</abbr>');
});

test('Google Docs and Drive links open in a new tab, other Google links stay', () => {
  assert.equal(pdfLinksNewTab('<a href="https://docs.google.com/forms/d/e/x/viewform">x</a>'), '<a href="https://docs.google.com/forms/d/e/x/viewform" target="_blank" rel="noopener">x</a>');
  assert.equal(pdfLinksNewTab('<a href="https://drive.google.com/file/d/x/view">x</a>'), '<a href="https://drive.google.com/file/d/x/view" target="_blank" rel="noopener">x</a>');
  assert.equal(pdfLinksNewTab('<a href="https://www.google.com/maps">x</a>'), '<a href="https://www.google.com/maps">x</a>');
});
