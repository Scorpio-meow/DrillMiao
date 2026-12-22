import { $, $$, h, icon, formatDateTime, formatDuration, prefersReducedMotion } from '../dom.js';
import { isChoice, optionLetter } from '../bank.js';
import { lettersText, optionVerdict } from '../choice.js';
import { setSelfGrade, shortAnswerGradeSource, summarize } from '../session.js';
import { buildExportRows, downloadText, exportFileName, toCsv, toJson } from '../export.js';
import { previousAttempt } from '../history.js';
import { createAnswerCard, rangeOf } from '../answer-card.js';
import { optionContent, questionImage } from '../question-media.js';
import { setupMenu, showModal, toast } from '../ui.js';
const PAGE_SIZE = 50;
const MODE_LABELS = Object.freeze({ exam: '模擬考', practice: '練習' });
const STATUS_INFO = Object.freeze({
    correct: { label: '答對', tag: 'tag tag--ok', icon: 'check' },
    wrong: { label: '答錯', tag: 'tag tag--bad', icon: 'x' },
    unanswered: { label: '未答', tag: 'tag tag--neutral', icon: 'minus' },
    pending: { label: '待自評', tag: 'tag', icon: 'info' }
});
const FILTERS = Object.freeze([
    { value: 'wrong', label: '錯題', empty: '沒有答錯的題目。' },
    { value: 'unanswered', label: '未答', empty: '每一題都有作答。' },
    { value: 'pending', label: '待自評', empty: '沒有需要自評的簡答題。' },
    { value: 'flagged', label: '標記', empty: '這次沒有標記任何題目。' },
    { value: 'all', label: '全部', empty: '沒有題目。' }
]);
const CARD_FILTERS = Object.freeze([
    { value: 'all', label: '全部', test: () => true },
    { value: 'wrong', label: '錯題', test: row => row.grade === 'wrong' },
    { value: 'flagged', label: '標記', test: row => row.flagged }
]);
const EXPORT_TYPES = Object.freeze({
    csv: { build: toCsv, mime: 'text/csv;charset=utf-8' },
    json: { build: toJson, mime: 'application/json;charset=utf-8' }
});
export function createResultView(ctx) {
    const root = $('[data-view="result"]');
    const list = $('[data-review-list]', root);
    const filtersHost = $('[data-review-filters]', root);
    const moreWrap = $('[data-review-more]', root);
    const moreButton = $('[data-review-more-button]', root);
    const emptyText = $('[data-review-empty]', root);
    const toggleAll = $('[data-review-toggle-all]', root);
    const cardSheet = $('#map-sheet');
    const cardState = { filter: 'all', range: 0 };
    const panelCard = createAnswerCard($('[data-card="result"]', root), {
        name: 'result',
        filters: CARD_FILTERS,
        state: cardState,
        onChange: renderCards,
        onSelect: openReview
    });
    const sheetCard = createAnswerCard($('[data-card="sheet"]', cardSheet), {
        name: 'result-sheet',
        filters: CARD_FILTERS,
        state: cardState,
        onChange: renderCards,
        onSelect: index => {
            cardSheet.close();
            openReview(index);
        }
    });
    let session = null;
    let summary = null;
    let filter = 'wrong';
    let keys = [];
    let shown = 0;
    const menu = setupMenu($('[data-export-menu]', root), { onSelect: item => exportAs(item.dataset.export) });
    function matches(question, value) {
        if (value === 'all') return true;
        if (value === 'flagged') return session.flags.includes(question.key);
        return summary.statuses.get(question.key) === value;
    }
    function availableFilters() {
        return FILTERS.filter(item => item.value !== 'pending' || summary.pending > 0);
    }
    function defaultFilter() {
        if (summary.wrong > 0) return 'wrong';
        if (summary.pending > 0) return 'pending';
        if (summary.unanswered > 0) return 'unanswered';
        return 'all';
    }
    function gradeOf(question) {
        const status = summary.statuses.get(question.key);
        return status === 'unanswered' ? null : status;
    }
    function renderCards() {
        const view = { gradeOf, currentIndex: null };
        panelCard.update(view);
        if (cardSheet.open) sheetCard.update(view);
    }
    function currentRecord() {
        return ctx.records.find(record => record.id === session.id);
    }
    function renderVerdict() {
        const record = currentRecord();
        const previous = record && session.label === undefined ? previousAttempt(ctx.records, record) : null;
        const passed = summary.isPassed;
        const parts = [h('p', { class: `graded__verdict ${passed ? 'is-passed' : 'is-failed'}` }, icon(passed ? 'check' : 'x'), `${passed ? '通過' : '未通過'}，及格 ${session.passingScore} 分`)];
        if (previous) {
            const diff = summary.score - previous.score;
            const text = diff === 0 ? `和上次一樣 ${previous.score} 分` : `比上次的 ${previous.score} 分${diff > 0 ? '進步' : '退步'} ${Math.abs(diff)} 分`;
            parts.push(h('p', { class: 'graded__compare', text }));
        }
        $('[data-verdict]', root).replaceChildren(...parts);
        const duration = `用時 ${formatDuration(session.elapsedMs)}${previous ? `（上次 ${formatDuration(previous.duration)}）` : ''}`;
        $('[data-summary-meta]', root).textContent = `${duration}，平均每題 ${formatDuration(session.elapsedMs / summary.total)}`;
    }
    function renderKpis() {
        const items = [['correct', summary.correct], ['wrong', summary.wrong], ['unanswered', summary.unanswered]];
        if (summary.pending > 0) items.push(['pending', summary.pending]);
        $('[data-kpis]', root).replaceChildren(...items.map(([status, value]) => h('div', { class: `kpi kpi--${status}` },
            h('dt', { class: 'kpi__label' }, icon(STATUS_INFO[status].icon), STATUS_INFO[status].label),
            h('dd', { class: 'kpi__value', text: String(value) }))));
    }
    function renderSummary() {
        summary = summarize(session);
        $('[data-score]', root).textContent = String(summary.score);
        $('[data-result-bank]', root).textContent = ctx.bankName(session.bankFile, session.bankTitle);
        $('[data-result-meta]', root).textContent = [session.label || MODE_LABELS[session.mode], `${summary.total} 題`, formatDateTime(session.finishedAt)].join('，');
        renderVerdict();
        renderKpis();
        $('[data-pending-note]', root).hidden = summary.pending === 0;
        $('[data-pending-text]', root).textContent = `有 ${summary.pending} 題簡答題和參考答案不完全相同，請自評，分數會立即更新。`;
        $('[data-drill]', root).disabled = summary.wrong === 0;
        $('[data-drill-label]', root).textContent = summary.wrong === 0 ? '沒有錯題' : `重練 ${summary.wrong} 題錯題`;
        $('[data-retake]', root).textContent = session.label === undefined ? '重新考試' : '再練一次';
        document.title = `${summary.score} 分 · ${ctx.bankName(session.bankFile, session.bankTitle)} · 刷題喵`;
        renderCards();
    }
    function renderFilters() {
        if (!availableFilters().some(item => item.value === filter)) filter = 'all';
        filtersHost.replaceChildren(...availableFilters().map(item => {
            const count = session.questions.filter(question => matches(question, item.value)).length;
            const input = h('input', { class: 'sr-input', type: 'radio', name: 'review-filter', value: item.value });
            input.checked = item.value === filter;
            return h('label', { class: 'tabs__item' }, input,
                h('span', { class: 'tabs__label' }, item.label, h('span', { class: 'tabs__count', text: String(count) })));
        }));
    }
    function statusTag(question) {
        const status = summary.statuses.get(question.key);
        const info = STATUS_INFO[status];
        const chosen = session.answers[question.key];
        const text = isChoice(question) && status === 'wrong' ? `你選 ${lettersText(chosen)}，正解 ${lettersText(question.answer)}` : info.label;
        return h('span', { class: info.tag, dataset: { statusTag: '' } }, icon(info.icon), text);
    }
    function optionList(question) {
        const chosen = session.answers[question.key] ?? '';
        return h('ol', { class: 'options options--review' }, question.options.map((_, index) => {
            const letter = optionLetter(index);
            const verdict = optionVerdict(question, letter, chosen);
            const bubble = h('span', { class: `bubble${chosen.includes(letter) ? ' is-marked' : ''}` }, h('span', { text: letter }));
            const body = h('span', { class: 'option__body' }, optionContent(question, index));
            if (!verdict) return h('li', { class: 'option' }, bubble, body);
            const wrong = verdict.state === 'wrong';
            if (wrong) bubble.append(icon('pen-circle', 'pen-circle'));
            body.append(h('span', { class: 'option__mark' }, icon(wrong ? 'x' : 'check'), verdict.text));
            return h('li', { class: `option is-${verdict.state}` }, bubble, body);
        }));
    }
    function note(title, text) {
        return h('div', { class: 'note' }, h('h3', { class: 'note__title', text: title }), h('p', { class: 'note__text', text }));
    }
    function saqBlock(question, item) {
        const answer = session.answers[question.key];
        const answered = Boolean(answer && answer.trim());
        const compare = h('div', { class: 'compare' },
            note('你的答案', answered ? answer : '（未作答）'),
            note('參考答案', question.answer || '題庫沒有提供參考答案'));
        if (!answered) return [compare];
        const grade = session.selfGrades[question.key];
        const auto = shortAnswerGradeSource(session, question) === 'auto'
            ? h('p', { class: 'field__hint', text: '你的答案與參考答案相符，已自動判定為答對；若判定有誤可以自行調整。' })
            : null;
        const button = (value, label, iconName) => {
            const element = h('button', { class: 'btn btn--sm', type: 'button', 'aria-pressed': String(grade === value), dataset: { grade: value } }, icon(iconName), label);
            element.addEventListener('click', () => {
                setSelfGrade(session, question.key, grade === value ? null : value);
                ctx.updateResult(session);
                renderSummary();
                renderFilters();
                refreshItem(item, question);
                $(`[data-grade="${value}"]`, item).focus();
            });
            return element;
        };
        return [compare, auto, h('div', { class: 'self-grade', role: 'group', 'aria-label': '自評' },
            h('span', { class: 'self-grade__prompt', text: '你的答案正確嗎？' }),
            button('correct', '我答對了', 'check'),
            button('wrong', '我答錯了', 'x'))];
    }
    function itemBody(question, item) {
        const parts = isChoice(question) ? [optionList(question)] : saqBlock(question, item);
        if (ctx.config.showExplanation && question.explanation) parts.push(note('解析', question.explanation));
        return h('div', { class: 'review-item__body' }, questionImage(question), parts);
    }
    function refreshItem(item, question) {
        const details = $('details', item);
        $('[data-status-tag]', details).replaceWith(statusTag(question));
        $('.review-item__body', details).replaceWith(itemBody(question, item));
    }
    function reviewItem(key) {
        const index = session.questions.findIndex(question => question.key === key);
        const question = session.questions[index];
        const item = h('li');
        const details = h('details', { class: 'review-item', dataset: { index } });
        details.append(h('summary', {},
            h('span', { class: 'review-item__no' }, h('span', { class: 'visually-hidden', text: '第 ' }), String(index + 1), h('span', { class: 'visually-hidden', text: ' 題' })),
            h('span', { class: 'review-item__preview', text: question.question }),
            h('span', { class: 'review-item__tags' },
                statusTag(question),
                session.flags.includes(key) ? h('span', { class: 'tag tag--flag' }, icon('flag'), '標記') : null),
            icon('chevron-down', 'icon chevron')));
        let rendered = false;
        const ensureBody = () => {
            if (rendered) return;
            rendered = true;
            details.append(itemBody(question, item));
        };
        details.addEventListener('toggle', () => {
            if (details.open) ensureBody();
        });
        if (filter === 'pending') {
            ensureBody();
            details.open = true;
        }
        item.append(details);
        return item;
    }
    function renderToggleAll() {
        const items = $$('.review-item', list);
        toggleAll.hidden = items.length === 0;
        toggleAll.textContent = items.some(details => !details.open) ? '全部展開' : '全部收合';
    }
    function renderMore() {
        const remaining = keys.length - shown;
        moreWrap.hidden = remaining <= 0;
        moreButton.textContent = `顯示更多（還有 ${remaining} 題）`;
    }
    function appendItems(count) {
        const next = Math.min(shown + count, keys.length);
        const items = keys.slice(shown, next).map(reviewItem);
        list.append(...items);
        shown = next;
        renderMore();
        renderToggleAll();
        return items;
    }
    function renderList() {
        keys = session.questions.filter(question => matches(question, filter)).map(question => question.key);
        shown = 0;
        list.replaceChildren();
        appendItems(PAGE_SIZE);
        emptyText.hidden = keys.length > 0;
        emptyText.textContent = FILTERS.find(item => item.value === filter).empty;
    }
    function openReview(index) {
        const { key } = session.questions[index];
        if (!keys.includes(key)) {
            filter = 'all';
            renderFilters();
            renderList();
        }
        const position = keys.indexOf(key);
        if (position >= shown) appendItems(Math.ceil((position + 1 - shown) / PAGE_SIZE) * PAGE_SIZE);
        const details = $(`.review-item[data-index="${index}"]`, list);
        details.open = true;
        $('summary', details).focus({ preventScroll: true });
        details.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
    function exportAs(type) {
        const now = new Date();
        const rows = buildExportRows(session, now.toISOString());
        const format = EXPORT_TYPES[type];
        downloadText(format.build(rows), exportFileName(session, now, type), format.mime);
        toast(`已匯出 ${type.toUpperCase()} 檔案`);
    }
    filtersHost.addEventListener('change', event => {
        filter = event.target.value;
        renderList();
    });
    toggleAll.addEventListener('click', () => {
        const items = $$('.review-item', list);
        const expand = items.some(details => !details.open);
        items.forEach(details => {
            details.open = expand;
        });
        renderToggleAll();
    });
    list.addEventListener('toggle', renderToggleAll, true);
    moreButton.addEventListener('click', () => {
        const [first] = appendItems(PAGE_SIZE);
        $('summary', first).focus();
    });
    $('[data-show-pending]', root).addEventListener('click', () => {
        filter = 'pending';
        renderFilters();
        renderList();
        const first = $('summary', list);
        if (first) first.focus();
    });
    $('[data-open-card]', root).addEventListener('click', () => {
        sheetCard.build(session, { graded: true });
        showModal(cardSheet);
        renderCards();
    });
    $('[data-drill]', root).addEventListener('click', () => {
        const wrongKeys = session.questions.filter(question => summary.statuses.get(question.key) === 'wrong').map(question => question.key);
        ctx.startDrill(session, wrongKeys);
    });
    $('[data-retake]', root).addEventListener('click', () => ctx.retake(session));
    return {
        name: 'result',
        focusTarget: () => $('#result-title', root),
        show() {
            session = ctx.result;
            summary = summarize(session);
            filter = defaultFilter();
            cardState.filter = 'all';
            cardState.range = rangeOf(0);
            panelCard.build(session, { graded: true });
            renderSummary();
            renderFilters();
            renderList();
        },
        hide() {
            menu.close({ restoreFocus: false });
            if (cardSheet.open) cardSheet.close();
        }
    };
}
