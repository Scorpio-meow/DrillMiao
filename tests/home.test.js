import { describe, expect, test } from 'bun:test';
import { bankMetaText } from '../js/views/home.js';
const bank = explanationCount => ({ questionCount: 100, typeCounts: { single: 100, multiple: 0, saq: 0 }, explanationCount });
describe('bankMetaText', () => {
    test('整套都有解析時只寫含解析', () => {
        expect(bankMetaText(bank(100))).toBe('100 題，單選，含解析');
    });
    test('只有部分題目有解析時寫出題數', () => {
        expect(bankMetaText(bank(20))).toBe('100 題，單選，20 題含解析');
    });
    test('沒有解析時不提解析', () => {
        expect(bankMetaText(bank(0))).toBe('100 題，單選');
    });
});
