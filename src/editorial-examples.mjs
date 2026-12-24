export const EDITORIAL_KINDS = [
  'mercado', 'economia', 'empresas', 'cripto', 'renda-fixa', 'explicativa',
];

/** Select a small, varied set of references for an editorial task. */
export function selectEditorialExamples(examples, kind, limit = 3) {
  if (!Array.isArray(examples) || !EDITORIAL_KINDS.includes(kind) ||
      !Number.isInteger(limit) || limit < 1) return [];
  const candidates = examples.filter(example =>
    example?.kind === kind && example.scenario === 'fictional' &&
    typeof example.facts === 'string' && typeof example.summary === 'string');
  const selected = [];
  const structures = new Set();
  for (const example of candidates) {
    if (structures.has(example.structure)) continue;
    selected.push(example);
    structures.add(example.structure);
    if (selected.length === limit) return selected;
  }
  for (const example of candidates) {
    if (!selected.includes(example)) selected.push(example);
    if (selected.length === limit) break;
  }
  return selected;
}
