import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkMigrations } from './check-migrations.mjs';

const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const base = ['20261005202837_add_presenter_links', '20261120143512_add_slide_notes'];

test('accepts the base plus a new migration generated after it', () => {
  const errors = checkMigrations({ local: [...base, '20261214110312_add_staff_invites'], base, now: NOW });
  assert.deepEqual(errors, []);
});

test('rejects a base migration that was removed or renamed', () => {
  const errors = checkMigrations({ local: [base[0]], base, now: NOW });
  assert.match(errors.join('\n'), /add_slide_notes está na base e sumiu/);
});

test('rejects an edited base migration', () => {
  const errors = checkMigrations({ local: base, base, edited: [base[1]], now: NOW });
  assert.match(errors.join('\n'), /foi editada/);
});

test('rejects names outside the Prisma format', () => {
  const errors = checkMigrations({ local: [...base, '20261214_AddThing'], base, now: NOW });
  assert.match(errors.join('\n'), /nome fora do formato/);
});

test('rejects a timestamp in the future and a round hour', () => {
  const errors = checkMigrations({ local: [...base, '20271214100000_later'], base, now: NOW });
  const text = errors.join('\n');
  assert.match(text, /no futuro/);
  assert.match(text, /horário redondo/);
});

test('rejects a new migration that sorts before the last base one', () => {
  const errors = checkMigrations({ local: [...base, '20261101093512_backdated'], base, now: NOW });
  assert.match(errors.join('\n'), /ordena antes da última migration da base/);
});

test('rejects two directories with the same timestamp', () => {
  const errors = checkMigrations({
    local: [...base, '20261214110312_one', '20261214110312_two'],
    base,
    now: NOW,
  });
  assert.match(errors.join('\n'), /timestamp 20261214110312 repetido/);
});

test('rejects a new migration without migration.sql', () => {
  const errors = checkMigrations({
    local: [...base, '20261214110312_empty'],
    base,
    hasSql: (n) => n !== '20261214110312_empty',
    now: NOW,
  });
  assert.match(errors.join('\n'), /falta migration.sql/);
});
