import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewEditorialStyle } from '../src/editorial-style.mjs';

test('sinaliza fórmulas e palavras mesmo com acentos e maiúsculas', () => {
  assert.ok(reviewEditorialStyle('Vale destacar que a medida é CRUCIAL.').length >= 2);
  assert.ok(reviewEditorialStyle('Não é um custo, é um investimento.').length);
  assert.ok(reviewEditorialStyle('A seamless approach.').length);
});

test('preserva datas, nomes de lugares e negações factuais', () => {
  assert.deepEqual(reviewEditorialStyle('A usina Nova Ponte reabre em março. A taxa não é divulgada.'), []);
});
