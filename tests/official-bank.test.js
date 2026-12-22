import { describe, expect, test } from 'bun:test';
import { normalizeQuestions } from '../js/bank.js';
import { compareQuestions, newestOfficial, officialQuery, parseOfficialText } from '../scripts/official-bank.js';
import { rawQuestion } from './helpers.js';
const COVER = '技術士技能檢定範例丙級學科測試參考資料\n檔案名稱 : 999993A01\n版次編號 : V115120115\n公告日期 : 115 年 12 月 01 日\n自 116 年 01 月 01 日起報檢者適用';
function parse(...pages) {
    return parseOfficialText([COVER, ...pages].join('\f'));
}
function bank(...questions) {
    return normalizeQuestions(questions.map(question => rawQuestion(question.id, question))).questions;
}
function ids(pairs) {
    return pairs.map(({ question, own }) => question?.id ?? own.id);
}
test('由檔名判斷職類與級別，其他題庫不比對', () => {
    expect(officialQuery('WDA_11800_Computer_Software_B.json')).toEqual({ profession: '11800', level: '2' });
    expect(officialQuery('WDA_14900_Accounting_C.json')).toEqual({ profession: '14900', level: '3' });
    expect(officialQuery('WDA_90006_Occupational_Safety.json')).toEqual({ profession: '90006', level: '0' });
    expect(officialQuery('IPAS-AI-L11-A.json')).toBeNull();
});
test('先看適用日期，再看版次', () => {
    const current = { effective: '115/01/01', version: 'V115120199' };
    const next = { effective: '116/01/01', version: 'V115092212' };
    const revised = { effective: '116/01/01', version: 'V115110318' };
    expect(newestOfficial([next, current, revised])).toBe(revised);
});
describe('讀取官方 PDF 文字', () => {
    test('版次、適用日期、換行、頁尾、跨頁與複選答案', () => {
        const result = parse(
            '99999 範例 丙級 工作項目 01：概論\n1. (2) 下列何者\n正確？ ①甲 ②乙\n丙 ③丁 ④戊 。\nPage 1 of 2',
            '2. (134) 下列哪些正確？ ①一 ②二 ③三 ④四 。\n99999 範例 丙級 工作項目 02：實務\n1. (1) 第二章 ①子 ②丑 ③寅 ④卯 。\nPage 2 of 2'
        );
        expect(result.version).toBe('V115120115');
        expect(result.effective).toBe('116/01/01');
        expect(result.questions.map(({ id, answer }) => [id, answer])).toEqual([['01-1', 'B'], ['01-2', 'ACD'], ['02-1', 'A']]);
        expect(result.questions[0].options).toEqual(['甲', '乙\n丙', '丁', '戊 。']);
    });
    test('內文中的「數字加括號」不會被當成新題目', () => {
        const { questions } = parse('99999 範例 工作項目 01：概論\n1. (1) 計算\n3. (2) 是步驟 ①甲 ②乙 。\n2. (2) 下一題 ①丙 ②丁 。');
        expect(questions.map(question => question.id)).toEqual(['1', '2']);
    });
    test('只有一個工作項目時題號不加前綴', () => {
        expect(parse('90006 範例 工作項目 01：概論\n1. (1) 題目 ①甲 ②乙 。').questions[0].id).toBe('1');
    });
    test('找不到版次時直接報錯', () => {
        expect(() => parseOfficialText('1. (1) 題目 ①甲 ②乙 。')).toThrow('找不到「版次編號」');
    });
});
describe('與題庫比對', () => {
    const official = (...lines) => parse(['99999 範例 工作項目 01：概論', ...lines].join('\n')).questions;
    const first = { id: 1, question: '下列何者 正確？', options: ['A. 甲', 'B. 乙'], answer: 'A' };
    const second = { id: 2, question: '下列何者錯誤？', options: ['A. 丙', 'B. 丁'], answer: 'B' };
    const firstLine = number => `${number}. (1) 下列何者正確？ ①甲 ②乙 。`;
    const secondLine = number => `${number}. (2) 下列何者錯誤？ ①丙 ②丁 。`;
    test('忽略空白、全形與句號', () => {
        const result = compareQuestions(official(firstLine(1), secondLine(2)), bank(first, second));
        expect(Object.values(result).flat()).toEqual([]);
    });
    test('答案不同、文字不同、選項對調', () => {
        const result = compareQuestions(
            official('1. (2) 下列何者正確？ ①甲 ②乙 。', '2. (2) 下列何者錯誤？ ①丁 ②丙 。'),
            bank(first, second)
        );
        expect(ids(result.answer)).toEqual(['1']);
        expect(ids(result.text)).toEqual(['2']);
    });
    test('前面插入新題時，後面的題目只列為題號改變', () => {
        const result = compareQuestions(
            official('1. (1) 全新的題目 ①子 ②丑 。', firstLine(2), secondLine(3)),
            bank(first, second)
        );
        expect(ids(result.added)).toEqual(['1']);
        expect(result.moved.map(({ question, own }) => [own.id, question.id])).toEqual([[1, '2'], [2, '3']]);
        expect([result.removed, result.answer, result.text]).toEqual([[], [], []]);
    });
    test('官方刪除的題目', () => {
        expect(ids(compareQuestions(official(firstLine(1)), bank(first, second)).removed)).toEqual([2]);
    });
    test('移到題幹的句尾與圖片選項不算差異', () => {
        const result = compareQuestions(
            official('1. (1) 在 ①甲 ②乙 的情況下成立 。', '2. (1) 下列何者為標章？ ① ② 。'),
            bank(
                { id: 1, question: '在＿＿＿的情況下成立', options: ['A. 甲', 'B. 乙'], answer: 'A' },
                { id: 2, question: '下列何者為標章？', options: ['A. 綠色圖案', 'B. 藍色圖案'], optionImages: ['a-1.webp', 'a-2.webp'], answer: 'A' }
            )
        );
        expect(Object.values(result).flat()).toEqual([]);
    });
});
