import { describe, expect, test } from 'bun:test';
import { normalizeQuestions } from '../js/bank.js';
import { DEFAULT_CONFIG } from '../js/storage.js';
import { createSession, setAnswer } from '../js/session.js';
import { EXPORT_COLUMNS, buildExportRows, csvEscape, csvSanitize, exportFileName, toCsv, toJson } from '../js/export.js';
import { rawQuestion, seededRandom } from './helpers.js';
const { questions } = normalizeQuestions([
    rawQuestion(1, { question: '=HYPERLINK("http://evil")', answer: 'A' }),
    rawQuestion(2, { question: '含有 "引號", 逗號\n與換行', answer: 'B' }),
    { id: 3, type: 'SAQ', question: '簡答', answer: '答案' }
]);
const session = createSession({
    bank: { file: 'ERP Planner_Reference Question Types_202509_V06.json', title: 'ERP規劃師' },
    questions,
    config: DEFAULT_CONFIG,
    random: seededRandom(1),
    now: () => 0,
    createId: () => 's1'
});
setAnswer(session, session.questions[0], 'A');
setAnswer(session, session.questions[1], 'C');
setAnswer(session, session.questions[2], '不同的答案');
test('匯出題目圖的替代文字', () => {
    const { questions: withImage } = normalizeQuestions([rawQuestion(1, { image: { file: 'a.webp', alt: '水滴標章' } })]);
    const [row] = buildExportRows({ ...session, questions: withImage }, '2026-12-22');
    expect(row['題目']).toBe('題目 1\n[圖：水滴標章]');
});
test('匯出複選題的題型與全部答案', () => {
    const { questions: multiple } = normalizeQuestions([rawQuestion(1, { type: 'multiple', answer: 'ACD' })]);
    const [row] = buildExportRows({ ...session, questions: multiple, answers: { [multiple[0].key]: 'AC' } }, '2026-12-22');
    expect(row['類型']).toBe('複選題');
    expect(Object.values(row)).toEqual(expect.arrayContaining(['AC', 'ACD', '否']));
});
describe('CSV 防護', () => {
    test.each([
        '=SUM(A1)', '+1', '-1', '@cmd', ' =1', '\t=1',
        '＝1', '＋1', '－1', '＠cmd', '\u200b=1', '\ufeff=1', '\0=1',
        '\ttext', '\rtext', '\ntext', '\0text'
    ])('公式前置單引號：%j', value => {
        expect(csvSanitize(value)).toBe(`'${value}`);
    });
    test.each(['正常文字', ' 前面有空白', 'a=b', '1－2', ''])('一般文字不變：%j', value => {
        expect(csvSanitize(value)).toBe(value);
    });
    test('每個欄位都加上引號，並跳脫內容中的引號', () => {
        expect(csvEscape('a "b", c')).toBe('"a ""b"", c"');
        expect(csvEscape('a\nb')).toBe('"a\nb"');
        expect(csvEscape('a;=1')).toBe('"a;=1"');
        expect(csvEscape(1)).toBe('"1"');
    });
});
test('匯出列包含結果文字與帶字母的選項', () => {
    const rows = buildExportRows(session, '2026-10-09T00:00:00.000Z');
    expect(rows.map(row => row['是否正確'])).toEqual(['是', '否', '待自評']);
    expect(rows[0]['選項']).toBe('A. 甲\nB. 乙\nC. 丙\nD. 丁');
    expect(rows[2]['類型']).toBe('簡答題');
    expect(Object.keys(rows[0])).toEqual([...EXPORT_COLUMNS]);
});
test('CSV 以 BOM 開頭、CRLF 分行並阻擋公式', () => {
    const csv = toCsv(buildExportRows(session, '2026-10-09T00:00:00.000Z'));
    expect(csv.startsWith('﻿"編號","ID",')).toBe(true);
    expect(csv.split('\r\n')).toHaveLength(4);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
});
test('JSON 匯出可被解析', () => {
    const rows = buildExportRows(session, 'now');
    expect(JSON.parse(toJson(rows))).toEqual(rows);
});
test('檔名使用題庫檔名的英數字', () => {
    const name = exportFileName(session, new Date(2026, 9, 9, 8, 5, 3), 'csv');
    expect(name).toBe('exam_result_erp-planner-reference-question-types-202509-v06_20261009_080503.csv');
});