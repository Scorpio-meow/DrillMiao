import { describe, expect, test } from 'bun:test';
import { MAX_LENGTH, applyDraft, createDraft, filledEntries, pageHasEvidence, pickDraft, reviewDraft } from '../scripts/explanation-draft.js';
import { rawQuestion } from './helpers.js';
const SOURCE = { url: 'https://law.example.test/article', evidence: '雇主應給付工資' };
const blank = id => rawQuestion(id, { explanation: undefined });
function entry(id, overrides = {}) {
    return { ...createDraft([blank(id)], 1)[0], explanation: '法規規定由雇主給付。', sources: [SOURCE], ...overrides };
}
test('草稿只列出沒有解析的題目，並限制題數', () => {
    const draft = createDraft([rawQuestion(1), blank(2), blank(3), blank(4)], 2);
    expect(draft.map(question => question.id)).toEqual([2, 3]);
    expect(filledEntries(draft)).toEqual([]);
});
test('可以從指定題號之後開始，略過先前留空的題目', () => {
    const raw = [blank('01-1'), blank('01-2'), blank('01-3')];
    expect(createDraft(raw, 5, '01-2').map(question => question.id)).toEqual(['01-3']);
    expect(() => createDraft(raw, 5, '09-9')).toThrow('題庫裡沒有第 09-9 題');
});
describe('指定題號', () => {
    const raw = ['02-1', '02-2', '02-3', '02-4', '02-5'].map(blank);
    const ids = selectors => pickDraft(raw, selectors).map(question => question.id);
    test('可以混用單一題號與範圍，照題庫順序列出且不重複', () => {
        expect(ids(['02-5', '02-1..02-2', '02-2'])).toEqual(['02-1', '02-2', '02-5']);
    });
    test('題號不存在或範圍顛倒時停止', () => {
        expect(() => ids(['02-9'])).toThrow('題庫裡沒有第 02-9 題');
        expect(() => ids(['02-3..02-1'])).toThrow('題號範圍前後顛倒：02-3..02-1');
    });
    test('已有解析的題目要先刪掉才能改寫', () => {
        expect(() => pickDraft([rawQuestion(1), blank(2)], ['1..2'])).toThrow('第 1 題已經有解析');
    });
});
describe('拒絕不能寫入的解析', () => {
    const problems = (overrides, raw = [blank(1)]) => reviewDraft(raw, [entry(1, overrides)]);
    test('有來源與摘錄的解析可以寫入', () => {
        expect(problems({})).toEqual([]);
    });
    test('沒有來源', () => {
        expect(problems({ sources: [] })).toEqual(['第 1 題：沒有來源，請補上來源或清空解析']);
    });
    test('來源不是 https 或沒有摘錄', () => {
        expect(problems({ sources: [{ url: '課本第 3 頁', evidence: ' ' }] })).toEqual([
            '第 1 題：來源不是 https 網址：課本第 3 頁',
            '第 1 題：來源沒有摘錄原文：課本第 3 頁'
        ]);
    });
    test('寫死選項字母', () => {
        expect(problems({ explanation: '選項 A 才正確' })).toHaveLength(1);
    });
    test('解析太長', () => {
        expect(problems({ explanation: '字'.repeat(MAX_LENGTH) })).toEqual([]);
        expect(problems({ explanation: '字'.repeat(MAX_LENGTH + 1) })).toEqual([`第 1 題：解析有 ${MAX_LENGTH + 1} 字，請縮短到 ${MAX_LENGTH} 字以內`]);
    });
    test('題庫已有解析、題目已改變、題號不存在', () => {
        expect(problems({}, [rawQuestion(1)])).toEqual(['第 1 題：題庫已經有解析，不會覆蓋']);
        expect(problems({ answer: 'C' })).toHaveLength(1);
        expect(problems({}, [blank(9)])).toEqual(['第 1 題：題庫裡沒有這一題']);
    });
    test('同一題出現兩次', () => {
        expect(reviewDraft([blank(1)], [entry(1), entry(1)])).toEqual(['第 1 題：草稿裡重複出現']);
    });
});
describe('寫回題庫', () => {
    test.each([['LF', '\n'], ['CRLF', '\r\n']])('只改到有解析的題目，保留 %s 換行', (_, eol) => {
        const text = `${JSON.stringify([blank(1), blank(2)], null, 2)}\n`.replaceAll('\n', eol);
        const result = applyDraft(text, [entry(2, { sources: [SOURCE, SOURCE] })]);
        const [first, second] = JSON.parse(result);
        expect(first).toEqual(JSON.parse(text)[0]);
        expect(second).toEqual({ ...blank(2), explanation: '法規規定由雇主給付。', sources: [SOURCE.url] });
        expect(result.startsWith(text.slice(0, text.indexOf('題目 2')))).toBe(true);
        expect(result.split(eol)).toHaveLength(text.split(eol).length + 4);
    });
    test('格式不同時不寫回', () => {
        expect(() => applyDraft(JSON.stringify([blank(1)]), [entry(1)])).toThrow('標準格式');
    });
});
test('摘錄比對忽略標籤與空白', () => {
    expect(pageHasEvidence('<p>雇主<b>應</b>\n給付 工資。</p>', '雇主應給付工資')).toBe(true);
    expect(pageHasEvidence('<p>勞工應給付工資</p>', '雇主應給付工資')).toBe(false);
    expect(pageHasEvidence('&#x96C7;&#20027;應給付&nbsp;&laquo;工資&raquo;', '雇主應給付«工資»')).toBe(true);
});
