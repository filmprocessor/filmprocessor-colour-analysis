import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ts = await import('typescript').then(
  (module) => module.default,
  (error) => {
    if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    return null;
  },
);
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const entries = Object.values(manifest.exports).map((entry) => ({
  module: new URL(`../${entry.default}`, import.meta.url),
  types: fileURLToPath(new URL(`../${entry.types}`, import.meta.url)),
}));

function declaredValues(file) {
  const program = ts.createProgram([file], { strict: true, noEmit: true });
  const checker = program.getTypeChecker();
  const source = checker.getSymbolAtLocation(program.getSourceFile(file));
  return checker
    .getExportsOfModule(source)
    .filter((symbol) => {
      const target =
        symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      return target.flags & ts.SymbolFlags.Value;
    })
    .map((symbol) => symbol.getName())
    .sort();
}

for (const entry of entries) {
  test(`${entry.types.split('/').pop()} declares the module's exports`, async (t) => {
    if (!ts) {
      t.skip('typescript is not installed');
      return;
    }
    let exported;
    try {
      exported = Object.keys(await import(entry.module)).sort();
    } catch (error) {
      if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
      t.skip('module needs dependencies that are not installed');
      return;
    }
    assert.deepEqual(declaredValues(entry.types), exported);
  });
}
