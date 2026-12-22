import { h, icon } from './dom.js';
import { TYPE_LABELS, isChoice, optionLetter } from './bank.js';
import { lettersText, optionVerdict } from './choice.js';
import { isAnswered, isFlagged } from './session.js';
const BLOCK_SIZE = 10;
const RANGE_SIZE = 50;
const GRADE_TEXT = Object.freeze({ correct: '答對', wrong: '答錯', pending: '待自評' });
const GRADE_ICON = Object.freeze({ correct: 'check', wrong: 'x', pending: 'info' });
export function rangeOf(index) {
    return Math.floor(index / RANGE_SIZE);
}
export function describeAnswer(session, question, grade) {
    const value = session.answers[question.key];
    const answered = isAnswered(question, value);
    return {
        answered,
        chosen: answered && isChoice(question) ? value : '',
        flagged: isFlagged(session, question.key),
        grade
    };
}
export function answerText(index, row) {
    const answer = row.answered ? `已答${row.chosen ? ` ${lettersText(row.chosen)}` : ''}` : '未答';
    return [`第 ${index + 1} 題`, answer, row.grade ? GRADE_TEXT[row.grade] : null, row.flagged ? '已標記' : null]
        .filter(Boolean)
        .join('，');
}
export function dotState(question, optionIndex, row) {
    if (!isChoice(question)) {
        if (!row.answered) return null;
        if (row.grade === 'correct') return 'right';
        return row.grade === 'wrong' ? 'wrong' : 'marked';
    }
    const letter = optionLetter(optionIndex);
    if (row.grade !== 'correct' && row.grade !== 'wrong') return row.chosen.includes(letter) ? 'marked' : null;
    const verdict = optionVerdict(question, letter, row.chosen);
    if (!verdict) return null;
    return verdict.state === 'correct' ? 'right' : verdict.state;
}
function chunk(items, size) {
    return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
}
function buildRow(question, index) {
    const dots = isChoice(question)
        ? question.options.map((_, optionIndex) => h('span', { dataset: { letter: optionLetter(optionIndex) } }))
        : [h('span', { dataset: { letter: TYPE_LABELS.saq } })];
    const mark = h('span', { class: 'answer-row__mark' });
    const button = h('button', { class: 'answer-row', type: 'button', dataset: { index } },
        h('span', { class: 'answer-row__no', text: String(index + 1) }),
        h('span', { class: 'answer-row__dots' }, dots),
        mark);
    return { button, dots, mark, question };
}
function paintRow({ button, dots, mark, question }, index, row, isCurrent) {
    dots.forEach((dot, dotIndex) => {
        const state = dotState(question, dotIndex, row);
        dot.className = `dot${isChoice(question) ? '' : ' dot--text'}${state ? ` is-${state}` : ''}`;
    });
    mark.replaceChildren(...(row.grade ? [icon(GRADE_ICON[row.grade])] : []));
    mark.className = `answer-row__mark${row.grade ? ` is-${row.grade}` : ''}`;
    button.classList.toggle('is-flagged', row.flagged);
    button.setAttribute('aria-label', answerText(index, row));
    if (isCurrent) {
        button.setAttribute('aria-current', 'step');
    } else {
        button.removeAttribute('aria-current');
    }
}
function legendItem(className, label) {
    return h('span', {}, h('i', { class: className }), label);
}
export function createAnswerCard(host, { name, filters, state, onSelect, onChange }) {
    const list = h('div', { class: 'answer-card__list' });
    const empty = h('p', { class: 'answer-card__empty', text: '沒有符合的題目' });
    let session = null;
    let rows = [];
    let counts = {};
    let radios = [];
    let rangeSelect = null;
    let shownKey = null;
    function build(nextSession, { graded }) {
        session = nextSession;
        shownKey = null;
        counts = {};
        rows = session.questions.map(buildRow);
        radios = filters.map(({ value }) => h('input', { class: 'sr-input', type: 'radio', name: `card-filter-${name}`, value }));
        const filterField = h('fieldset', { class: 'answer-card__filters' },
            h('legend', { class: 'visually-hidden', text: '篩選題號' }),
            h('div', { class: 'tabs' }, filters.map(({ value, label }, index) => {
                counts[value] = h('span', { class: 'tabs__count' });
                return h('label', { class: 'tabs__item' }, radios[index], h('span', { class: 'tabs__label' }, label, counts[value]));
            })));
        filterField.addEventListener('change', event => {
            state.filter = event.target.value;
            onChange();
        });
        rangeSelect = h('select', { class: 'input answer-card__range', 'aria-label': '題號範圍' }, chunk(rows, RANGE_SIZE).map((part, index) => {
            const first = index * RANGE_SIZE + 1;
            return h('option', { value: index, text: `第 ${first}–${first + part.length - 1} 題` });
        }));
        rangeSelect.addEventListener('change', () => {
            state.range = Number(rangeSelect.value);
            onChange();
        });
        const legend = h('div', { class: 'answer-card__legend', 'aria-hidden': 'true' },
            legendItem('dot is-marked', '已答'),
            graded ? legendItem('dot is-right', '正確答案') : null,
            graded && session.questions.some(question => question.type === 'multiple') ? legendItem('dot is-missed', '漏選') : null,
            graded ? legendItem('dot is-wrong', '答錯') : null,
            legendItem('answer-card__flag', '標記'));
        host.replaceChildren(h('div', { class: 'answer-card__timing', 'aria-hidden': 'true' }), filterField, rangeSelect, list, empty, legend);
    }
    function layout(visible) {
        const key = visible.join(',');
        if (key === shownKey) return;
        shownKey = key;
        list.replaceChildren(...chunk(visible, BLOCK_SIZE).map(part =>
            h('ol', { class: 'answer-block' }, part.map(index => h('li', {}, rows[index].button)))));
        list.scrollTop = 0;
    }
    function update({ gradeOf, currentIndex }) {
        const described = session.questions.map(question => describeAnswer(session, question, gradeOf(question)));
        filters.forEach(({ value, test }, index) => {
            counts[value].textContent = String(described.filter(test).length);
            radios[index].checked = value === state.filter;
        });
        const active = filters.find(({ value }) => value === state.filter);
        const paged = rows.length > RANGE_SIZE && state.filter === 'all';
        rangeSelect.hidden = !paged;
        rangeSelect.value = String(state.range);
        const visible = described
            .map((_, index) => index)
            .filter(index => active.test(described[index]) && (!paged || rangeOf(index) === state.range));
        visible.forEach(index => paintRow(rows[index], index, described[index], index === currentIndex));
        layout(visible);
        empty.hidden = visible.length > 0;
    }
    function revealRow(index) {
        const row = rows[index].button;
        if (!row.isConnected) return;
        const box = row.getBoundingClientRect();
        const frame = list.getBoundingClientRect();
        if (box.top < frame.top || box.bottom > frame.bottom) list.scrollTop += box.top - frame.top - (frame.height - box.height) / 2;
    }
    list.addEventListener('click', event => {
        const row = event.target.closest('.answer-row');
        if (row) onSelect(Number(row.dataset.index));
    });
    return { build, update, revealRow };
}
