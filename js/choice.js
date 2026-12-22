export function lettersText(value) {
    return [...value].join('、');
}
export function toggleLetter(value, letter) {
    const letters = value.includes(letter) ? [...value].filter(item => item !== letter) : [...value, letter];
    return letters.sort().join('');
}
export function optionVerdict(question, letter, chosen) {
    const isKey = question.answer.includes(letter);
    const isChosen = chosen.includes(letter);
    if (!isKey && !isChosen) return null;
    if (!isKey) return { state: 'wrong', text: '你的答案' };
    if (isChosen) return { state: 'correct', text: question.type === 'multiple' ? '正確答案，你有選' : '正確答案，你答對了' };
    if (question.type === 'multiple' && chosen) return { state: 'missed', text: '正確答案，你漏選了' };
    return { state: 'correct', text: '正確答案' };
}
export function selectionText(question, value) {
    if (question.type !== 'multiple') return `已選擇 ${value}`;
    return value ? `目前選了 ${lettersText(value)}` : '未作答';
}
