import { describe, expect, test } from 'bun:test';
import { answerText, describeAnswer, dotState, rangeOf } from '../js/answer-card.js';
const single = { key: 'q0', type: 'single', options: ['甲', '乙', '丙', '丁'], answer: 'B' };
const multiple = { key: 'q2', type: 'multiple', options: ['甲', '乙', '丙', '丁'], answer: 'ACD' };
const saq = { key: 'q1', type: 'saq', options: [], answer: '參考答案' };
function describeWith(question, value, grade, flags = []) {
    return describeAnswer({ answers: value === undefined ? {} : { [question.key]: value }, flags }, question, grade);
}
function dots(question, row) {
    return question.options.map((_, index) => dotState(question, index, row));
}
describe('答案卡畫記', () => {
    test('作答中只塗選到的選項，不透露正解', () => {
        expect(dots(single, describeWith(single, 'C', null))).toEqual([null, null, 'marked', null]);
        expect(dots(single, describeWith(single, undefined, null))).toEqual([null, null, null, null]);
    });
    test('批改後標出正解與選錯的選項', () => {
        expect(dots(single, describeWith(single, 'C', 'wrong'))).toEqual([null, 'right', 'wrong', null]);
        expect(dots(single, describeWith(single, 'B', 'correct'))).toEqual([null, 'right', null, null]);
    });
    test('複選題塗滿所有選到的選項，批改後分別標出選對、漏選與多選的選項', () => {
        expect(dots(multiple, describeWith(multiple, 'AB', null))).toEqual(['marked', 'marked', null, null]);
        expect(dots(multiple, describeWith(multiple, 'AB', 'wrong'))).toEqual(['right', 'wrong', 'missed', 'missed']);
        expect(dots(multiple, describeWith(multiple, 'ACD', 'correct'))).toEqual(['right', null, 'right', 'right']);
        expect(dots(multiple, describeWith(multiple, undefined, 'unanswered'))).toEqual([null, null, null, null]);
    });
    test('簡答題依自評結果顯示', () => {
        expect(dotState(saq, 0, describeWith(saq, undefined, null))).toBeNull();
        expect(dotState(saq, 0, describeWith(saq, '我的答案', 'pending'))).toBe('marked');
        expect(dotState(saq, 0, describeWith(saq, '我的答案', 'correct'))).toBe('right');
        expect(dotState(saq, 0, describeWith(saq, '我的答案', 'wrong'))).toBe('wrong');
    });
});
test('按鈕名稱包含題號、作答、批改與標記', () => {
    expect(answerText(0, describeWith(single, undefined, null))).toBe('第 1 題，未答');
    expect(answerText(11, describeWith(single, 'C', 'wrong', ['q0']))).toBe('第 12 題，已答 C，答錯，已標記');
    expect(answerText(4, describeWith(multiple, 'AC', 'wrong'))).toBe('第 5 題，已答 A、C，答錯');
    expect(answerText(1, describeWith(saq, '我的答案', 'pending'))).toBe('第 2 題，已答，待自評');
});
test('每 50 題分成一段', () => {
    expect([0, 49, 50, 440].map(rangeOf)).toEqual([0, 0, 1, 8]);
});
