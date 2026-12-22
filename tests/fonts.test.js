import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
const WOFF2_HEADER_BYTES = 48;
const CMAP_TAG = 0;
const GLYF_TAG = 10;
const LOCA_TAG = 11;
const CUSTOM_TAG = 63;
const NULL_TRANSFORM = 3;
const SEGMENT_FORMAT = 4;
function readText(path) {
    return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
}
function readBase128(bytes, start) {
    let value = 0;
    let offset = start;
    let byte = 0;
    do {
        byte = bytes[offset++];
        value = value * 128 + (byte & 127);
    } while (byte & 128);
    return { value, offset };
}
function readCmapTable(bytes) {
    let offset = WOFF2_HEADER_BYTES;
    let position = 0;
    let cmap = null;
    for (let index = 0; index < bytes.readUInt16BE(12); index++) {
        const flags = bytes[offset++];
        const tag = flags & 63;
        const transform = flags >> 6;
        if (tag === CUSTOM_TAG) offset += 4;
        const original = readBase128(bytes, offset);
        offset = original.offset;
        let length = original.value;
        const transformed = tag === GLYF_TAG || tag === LOCA_TAG ? transform !== NULL_TRANSFORM : transform !== 0;
        if (transformed) {
            const stored = readBase128(bytes, offset);
            offset = stored.offset;
            length = stored.value;
        }
        if (tag === CMAP_TAG) cmap = { start: position, end: position + length };
        position += length;
    }
    const tables = brotliDecompressSync(bytes.subarray(offset, offset + bytes.readUInt32BE(20)));
    return tables.subarray(cmap.start, cmap.end);
}
function fontCharacters(path) {
    const cmap = readCmapTable(readFileSync(new URL(`../${path}`, import.meta.url)));
    const characters = new Set();
    for (let index = 0; index < cmap.readUInt16BE(2); index++) {
        const table = cmap.subarray(cmap.readUInt32BE(8 + index * 8));
        if (table.readUInt16BE(0) !== SEGMENT_FORMAT) continue;
        const span = table.readUInt16BE(6);
        for (let segment = 0; segment < span; segment += 2) {
            const end = table.readUInt16BE(14 + segment);
            const start = table.readUInt16BE(16 + span + segment);
            for (let code = start; code <= end && code !== 0xFFFF; code++) characters.add(String.fromCharCode(code));
        }
    }
    return characters;
}
function missing(text, characters) {
    return [...new Set(text)].filter(character => character.trim() && !characters.has(character));
}
const catalog = JSON.parse(readText('json/banks.json'));
const bankTitles = catalog.banks.map(bank => bank.shortTitle).join('');
const groupTitles = catalog.groups.map(group => group.title).join('');
const headings = [...readText('index.html').matchAll(/<h[123][^>]*>([^<]*)<\/h[123]>/g)].map(match => match[1]).join('');
const dialogTitles = [...readText('app.js').matchAll(/title: '([^']+)'/g)].map(match => match[1]).join('');
describe('網頁字型子集', () => {
    const ming = fontCharacters('assets/fonts/noto-serif-tc-800.woff2');
    const hand = fontCharacters('assets/fonts/iansui.woff2');
    const numerals = fontCharacters('assets/fonts/barlow-600.woff2');
    test('標題字型包含所有題庫短名、分組名稱與介面標題', () => {
        expect(missing(`刷題喵${bankTitles}${groupTitles}${headings}${dialogTitles}`, ming)).toEqual([]);
    });
    test('手寫字型包含准考證上的題庫短名與分數', () => {
        expect(missing(`${bankTitles}0123456789分`, hand)).toEqual([]);
    });
    test('數字字型包含數字與選項字母', () => {
        expect(missing('0123456789ABCDEFGHIJ/:–', numerals)).toEqual([]);
    });
});
