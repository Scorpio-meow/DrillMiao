import { $, $$, h, icon, announce, formatDateTime } from '../dom.js';
import { TYPE_LABELS } from '../bank.js';
import { COUNT_CHOICES } from '../storage.js';
import { resolveCount, summarize } from '../session.js';
import { bankStats } from '../history.js';
import { spineClass } from '../spines.js';
import { trackHeight } from '../ui.js';
const MODE_LABELS = Object.freeze({ exam: '模擬考', practice: '練習' });
const ERROR_ANNOUNCE_DELAY_MS = 500;
const MODE_HINTS = Object.freeze({
    exam: '交卷後才顯示對錯與解析',
    practice: '每題核對後馬上看對錯與解析'
});
export function bankMetaText(bank) {
    const types = Object.entries(TYPE_LABELS).filter(([type]) => bank.typeCounts[type] > 0);
    const typeText = types.length === 1 ? types[0][1] : types.map(([type, label]) => `${label} ${bank.typeCounts[type]}`).join('、');
    const parts = [`${bank.questionCount} 題`, typeText];
    if (bank.explanationCount > 0) parts.push(bank.explanationCount === bank.questionCount ? '含解析' : `${bank.explanationCount} 題含解析`);
    return parts.join('，');
}
function orderText({ shuffleQuestions, shuffleOptions }) {
    if (shuffleQuestions && shuffleOptions) return '題目與選項隨機排列';
    if (shuffleQuestions) return '題目隨機排列';
    if (shuffleOptions) return '選項隨機排列';
    return '依題庫順序出題';
}
export function settingsText(config) {
    return [
        `及格 ${config.passingScore} 分`,
        orderText(config),
        config.showExplanation ? null : '不顯示解析',
        config.showTimer ? null : '不顯示計時',
        config.shortcuts ? null : '關閉單鍵快捷鍵'
    ].filter(Boolean).join('，');
}
export function createHomeView(ctx) {
    const root = $('[data-view="home"]');
    const groupsHost = $('[data-bank-groups]', root);
    const startButton = $('[data-start]', root);
    const customWrap = $('[data-custom-count]', root);
    const customInput = $('#custom-count-input', root);
    const customError = $('[data-custom-count-error]', root);
    const passingInput = $('#passing-score-input', root);
    const passingError = $('[data-passing-error]', root);
    const resumeSection = $('[data-resume]', root);
    const ticket = $('[data-ticket]', root);
    const ticketHeight = trackHeight(ticket, '--floor-h');
    const belowButton = $('[data-books-below]', root);
    const layoutObserver = new ResizeObserver(renderBelow);
    let bankState = { file: null, status: 'idle', message: '' };
    const editing = new WeakSet();
    const announced = new WeakSet();
    let errorAnnounceTimer = 0;
    let pendingErrorInput = null;
    function selectedBank() {
        return ctx.catalog.byFile.get(ctx.config.bank);
    }
    function renderShelf() {
        groupsHost.replaceChildren(...ctx.catalog.groups.map(group => {
            const banks = ctx.catalog.banks.filter(bank => bank.group === group.id);
            const labelId = `bank-group-${group.id}`;
            return h('div', { class: 'shelf__group', role: 'group', 'aria-labelledby': labelId },
                h('p', { class: 'shelf__label', id: labelId, text: group.title }),
                h('div', { class: 'shelf__books' }, banks.map(book)));
        }));
    }
    function book(bank) {
        const stats = bankStats(ctx.records, bank.file);
        const input = h('input', { class: 'sr-input', type: 'radio', name: 'bank', value: bank.file });
        input.checked = bank.file === ctx.config.bank;
        const label = h('label', { class: `book ${spineClass(ctx.catalog, bank.file)}` },
            input,
            h('span', { class: 'book__title', text: bank.shortTitle }),
            bank.subtitle ? h('span', { class: 'visually-hidden', text: bank.subtitle }) : null,
            icon('check', 'icon book__check'),
            h('span', { class: 'book__count' }, String(bank.questionCount), h('span', { class: 'visually-hidden', text: ' 題' })),
            stats
                ? h('span', { class: 'book__score' }, h('span', { class: 'visually-hidden', text: '上次 ' }), String(stats.last.score), h('span', { class: 'visually-hidden', text: ' 分' }))
                : null);
        label.style.setProperty('--leaves', String(Math.sqrt(bank.questionCount)));
        return label;
    }
    function booksBelow() {
        const edge = ticket.getBoundingClientRect().top;
        const books = $$('.book', groupsHost).map(book => {
            const title = $('.book__title', book).getBoundingClientRect();
            return { book, row: book.getBoundingClientRect().bottom, visible: title.top + title.width <= edge };
        });
        const visibleRows = new Set(books.filter(item => item.visible).map(item => item.row));
        return books.filter(item => !visibleRows.has(item.row)).map(item => item.book);
    }
    function renderBelow() {
        const count = booksBelow().length;
        belowButton.hidden = count === 0;
        $('[data-books-below-label]', belowButton).textContent = `下面還有 ${count} 本`;
    }
    function showBelow() {
        const [book] = booksBelow();
        book.closest('.shelf__group').scrollIntoView({ block: 'nearest' });
        $('input', book).focus({ preventScroll: true });
    }
    function availableCount() {
        return selectedBank().questionCount;
    }
    function renderCountChoices() {
        const total = availableCount();
        const choices = COUNT_CHOICES.filter(value => value < total);
        const checkedValue = ctx.config.count === 'custom' ? 'custom' : (ctx.config.count === 'all' || ctx.config.count >= total ? 'all' : String(ctx.config.count));
        const mark = (value, label, unit) => {
            const input = h('input', { class: 'sr-input', type: 'radio', name: 'count', value });
            input.checked = value === checkedValue;
            return h('label', { class: 'mark' }, input, h('span', { class: 'bubble bubble--sm' }), h('span', {}, label, unit ? h('span', { class: 'visually-hidden', text: unit }) : null));
        };
        $('[data-count-choices]', root).replaceChildren(
            ...choices.map(value => mark(String(value), String(value), ' 題')),
            mark('all', '全部', ` ${total} 題`),
            mark('custom', '自訂', null));
        customInput.max = String(total);
        customInput.value = String(ctx.config.customCount);
        customWrap.hidden = ctx.config.count !== 'custom';
        validateCustomCount();
    }
    function syncFieldError(input, error, valid, message) {
        const shown = !valid && (input.matches(':user-invalid') || !editing.has(input));
        error.textContent = shown ? message : '';
        error.hidden = !shown;
        input.setAttribute('aria-invalid', String(shown));
        if (shown) {
            input.setAttribute('aria-describedby', error.id);
        } else {
            input.removeAttribute('aria-describedby');
        }
        if (!shown) announced.delete(input);
        if (!shown && pendingErrorInput === input) {
            clearTimeout(errorAnnounceTimer);
            pendingErrorInput = null;
        }
        return valid;
    }
    function validateCustomCount() {
        const valid = ctx.config.count !== 'custom' || customInput.validity.valid;
        return syncFieldError(customInput, customError, valid, `請輸入 1 到 ${availableCount()} 的整數`);
    }
    function validatePassingScore() {
        return syncFieldError(passingInput, passingError, passingInput.validity.valid, '及格分數必須是 0 到 100 的整數');
    }
    function commitField(input, error, validate) {
        editing.delete(input);
        validate();
        if (error.hidden || announced.has(input) || root.hidden) return;
        clearTimeout(errorAnnounceTimer);
        pendingErrorInput = input;
        const message = `${input.labels[0].textContent}：${error.textContent}`;
        errorAnnounceTimer = setTimeout(() => {
            pendingErrorInput = null;
            announced.add(input);
            announce(message);
        }, ERROR_ANNOUNCE_DELAY_MS);
    }
    function renderSubject(bank) {
        const stats = bankStats(ctx.records, bank.file);
        $('[data-start-bank-name]', root).textContent = bank.shortTitle;
        $('[data-start-bank-subtitle]', root).textContent = bank.subtitle ? `${bank.subtitle}，` : '';
        $('[data-start-bank-meta]', root).textContent = bankMetaText(bank);
        const last = $('[data-start-bank-last]', root);
        last.hidden = !stats;
        if (stats) last.replaceChildren('上次 ', h('strong', { text: String(stats.last.score) }), ' 分，最佳 ', h('strong', { text: String(stats.best.score) }), ' 分');
    }
    function renderStart() {
        const bank = selectedBank();
        renderSubject(bank);
        $$('input[name="mode"]', root).forEach(input => {
            input.checked = input.value === ctx.config.mode;
        });
        $('[data-mode-hint]', root).textContent = MODE_HINTS[ctx.config.mode];
        $$('[data-setting]', root).forEach(input => {
            input.checked = ctx.config[input.dataset.setting];
        });
        $('[data-advanced-summary]', root).textContent = settingsText(ctx.config);
        if (document.activeElement !== passingInput) passingInput.value = String(ctx.config.passingScore);
        $('[data-bank-error]', root).hidden = bankState.status !== 'error';
        $('[data-bank-error-text]', root).textContent = bankState.message;
        const ready = bankState.status === 'ready' && validateCustomCount() && validatePassingScore();
        const readyLabel = ready ? `開始 ${resolveCount(ctx.config, availableCount())} 題` : '開始';
        $('[data-start-label]', root).textContent = bankState.status === 'loading' ? '題庫載入中…' : readyLabel;
        startButton.disabled = !ready;
    }
    function renderResume() {
        const progress = ctx.progress;
        resumeSection.hidden = !progress;
        if (!progress) return;
        const summary = summarize(progress);
        $('[data-resume-title]', root).textContent = `${ctx.bankName(progress.bankFile, progress.bankTitle)}做到第 ${progress.currentIndex + 1} 題`;
        $('[data-resume-meta]', root).textContent = [progress.label || MODE_LABELS[progress.mode], `已答 ${summary.answered} / ${summary.total} 題`, `${formatDateTime(progress.startedAt)} 開始`].join('，');
    }
    async function loadSelectedBank() {
        const file = ctx.config.bank;
        bankState = { file, status: 'loading', message: '' };
        renderStart();
        try {
            await ctx.loadBank(file);
            if (ctx.config.bank !== file) return;
            bankState = { file, status: 'ready', message: '' };
        } catch (error) {
            if (ctx.config.bank !== file) return;
            bankState = { file, status: 'error', message: `題庫載入失敗：${error.message}` };
        }
        renderCountChoices();
        renderStart();
    }
    function selectBank(file) {
        ctx.setBank(file);
        renderCountChoices();
        loadSelectedBank();
    }
    async function start() {
        if (startButton.disabled) return;
        await ctx.startFromBank(ctx.config.bank, ctx.config.mode);
    }
    groupsHost.addEventListener('change', event => {
        if (event.target.name !== 'bank') return;
        selectBank(event.target.value);
        event.target.closest('.book').scrollIntoView({ block: 'nearest' });
    });
    root.addEventListener('change', event => {
        const input = event.target;
        if (input.name === 'mode') {
            ctx.config.mode = input.value;
        } else if (input.name === 'count') {
            ctx.config.count = input.value === 'all' || input.value === 'custom' ? input.value : Number(input.value);
            customWrap.hidden = ctx.config.count !== 'custom';
            if (ctx.config.count === 'custom') customInput.focus();
        } else if (input.dataset.setting) {
            ctx.config[input.dataset.setting] = input.checked;
        } else {
            return;
        }
        ctx.saveConfig();
        renderStart();
    });
    customInput.addEventListener('input', () => {
        editing.add(customInput);
        if (validateCustomCount()) {
            ctx.config.customCount = Number(customInput.value);
            ctx.saveConfig();
        }
        renderStart();
    });
    passingInput.addEventListener('input', () => {
        editing.add(passingInput);
        if (validatePassingScore()) {
            ctx.config.passingScore = Number(passingInput.value);
            ctx.saveConfig();
        }
        renderStart();
    });
    [[customInput, customError, validateCustomCount], [passingInput, passingError, validatePassingScore]].forEach(([input, error, validate]) => {
        input.addEventListener('change', () => commitField(input, error, validate));
        input.addEventListener('blur', () => commitField(input, error, validate));
    });
    $('[data-bank-retry]', root).addEventListener('click', loadSelectedBank);
    startButton.addEventListener('click', start);
    belowButton.addEventListener('click', showBelow);
    $('[data-resume-continue]', root).addEventListener('click', () => ctx.resumeProgress());
    $('[data-resume-discard]', root).addEventListener('click', () => ctx.discardAndRestart());
    return {
        name: 'home',
        title: '刷題喵 DrillMiao',
        focusTarget: () => $('#home-title', root),
        show() {
            renderShelf();
            renderResume();
            renderCountChoices();
            ticketHeight.start();
            layoutObserver.observe(ticket);
            layoutObserver.observe(groupsHost.parentElement);
            document.addEventListener('scroll', renderBelow, { passive: true });
            window.addEventListener('resize', renderBelow);
            if (bankState.file !== ctx.config.bank || bankState.status === 'error') {
                loadSelectedBank();
            } else {
                renderStart();
            }
        },
        hide() {
            ticketHeight.stop();
            layoutObserver.disconnect();
            document.removeEventListener('scroll', renderBelow);
            window.removeEventListener('resize', renderBelow);
            clearTimeout(errorAnnounceTimer);
            pendingErrorInput = null;
        },
        refresh() {
            renderShelf();
            renderResume();
            renderCountChoices();
            renderStart();
        }
    };
}
