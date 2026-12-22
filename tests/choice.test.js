import { describe, expect, test } from 'bun:test';
import { lettersText, optionVerdict, selectionText, toggleLetter } from '../js/choice.js';
const single = { type: 'single', options: ['甲', '乙', '丙', '丁'], answer: 'B' };
const multiple = { type: 'multiple', options: ['甲', '乙', '丙', '丁'], answer: 'ACD' };
function verdicts(question, chosen) {
    return ['A', 'B', 'C', 'D'].map(letter => optionVerdict(question, letter, chosen)?.text ?? null);
}
describe('複選題選項', () => {
    test('再選一次會取消，字母維持排序', () => {
        expect(toggleLetter('', 'C')).toBe('C');
        expect(toggleLetter('C', 'A')).toBe('AC');
        expect(toggleLetter('AC', 'C')).toBe('A');
        expect(toggleLetter('A', 'A')).toBe('');
    });
    test('分別標出選對、漏選與多選', () => {
        expect(['A', 'B', 'C', 'D'].map(letter => optionVerdict(multiple, letter, 'AB').state)).toEqual(['correct', 'wrong', 'missed', 'missed']);
        expect(verdicts(multiple, 'AB')).toEqual(['正確答案，你有選', '你的答案', '正確答案，你漏選了', '正確答案，你漏選了']);
        expect(verdicts(multiple, 'ACD')).toEqual(['正確答案，你有選', null, '正確答案，你有選', '正確答案，你有選']);
    });
    test('未作答只標出正確答案', () => {
        expect(verdicts(multiple, '')).toEqual(['正確答案', null, '正確答案', '正確答案']);
    });
});
test('單選題標出正解與選錯的選項', () => {
    expect(verdicts(single, 'C')).toEqual([null, '正確答案', '你的答案', null]);
    expect(verdicts(single, 'B')).toEqual([null, '正確答案，你答對了', null, null]);
});
test('朗讀目前的選擇', () => {
    expect(selectionText(single, 'B')).toBe('已選擇 B');
    expect(selectionText(multiple, 'AC')).toBe('目前選了 A、C');
    expect(selectionText(multiple, '')).toBe('未作答');
    expect(lettersText('ACD')).toBe('A、C、D');
});
