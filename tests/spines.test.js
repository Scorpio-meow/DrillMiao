import { expect, test } from 'bun:test';
import catalogJson from '../json/banks.json';
import { validateCatalog } from '../js/catalog.js';
import { spineClass } from '../js/spines.js';
const catalog = validateCatalog(catalogJson);
function spineOf(shortTitle) {
    return spineClass(catalog, catalog.banks.find(bank => bank.shortTitle === shortTitle).file);
}
test('同一系列的題庫用同一種書背', () => {
    expect(spineOf('L12 · A 卷')).toBe(spineOf('L12 · D 卷'));
    expect(spineOf('L11 · A 卷')).not.toBe(spineOf('L12 · A 卷'));
});
test('每個題庫都有書背樣式，已移除的題庫用中性書背', () => {
    catalog.banks.forEach(bank => expect(spineClass(catalog, bank.file)).toMatch(/^spine-[1-8]$/));
    expect(spineClass(catalog, 'removed.json')).toBe('spine-none');
});
