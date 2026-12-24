import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { EDITORIAL_KINDS, selectEditorialExamples } from '../src/editorial-examples.mjs';

const examples = JSON.parse(await readFile(new URL('../data/editorial-examples.json', import.meta.url), 'utf8'));

test('banco contém exemplos fictícios completos para cada tipo', () => {
  assert.equal(new Set(examples.map(example => example.id)).size, examples.length);
  for (const kind of EDITORIAL_KINDS) {
    assert.ok(examples.filter(example => example.kind === kind).length >= 3);
  }
  for (const example of examples) {
    assert.ok(EDITORIAL_KINDS.includes(example.kind));
    assert.equal(example.scenario, 'fictional');
    for (const key of ['id', 'structure', 'facts', 'title', 'summary', 'editorialNote']) {
      assert.ok(typeof example[key] === 'string' && example[key].trim());
    }
  }
});

test('seleciona referências do tipo solicitado sem exceder o limite', () => {
  const selected = selectEditorialExamples(examples, 'empresas', 2);
  assert.equal(selected.length, 2);
  assert.ok(selected.every(example => example.kind === 'empresas'));
  assert.deepEqual(selectEditorialExamples(examples, 'desconhecido'), []);
  assert.deepEqual(selectEditorialExamples(examples, 'mercado', 0), []);
});
