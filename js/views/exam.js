import { $, h, icon, announce, formatClock, isTextEntry, prefersReducedMotion } from '../dom.js';
import { TYPE_LABELS, isChoice, optionLetter } from '../bank.js';
import { lettersText, optionVerdict, selectionText, toggleLetter } from '../choice.js';
import {
    firstUnansweredIndex,
    isAnswered,
    isFlagged,
    isRevealed,
    questionStatus,
    reveal,
    setAnswer,
    setSelfGrade,
    shortAnswerGradeSource,
    summarize,
    toggleFlag
} from '../session.js';
import { createAnswerCard, rangeOf } from '../answer-card.js';
import { optionContent, preloadImages, questionImage } from '../question-media.js';
import { showModal, trackHeight } from '../ui.js';
const MODE_LABELS = Object.freeze({ exam: '模擬考', practice: '練習' });
const SAVE_DELAY_MS = 400;
const MAX_ANSWER_LENGTH = 2000;
const DOUBLE_PRESS_MS = 350;
const TURN_MS = 180;
const TURN_OFFSET_PX = 14;
const CARD_FILTERS = Object.freeze([
    { value: 'all', label: '全部', test: () => true },
    { value: 'unanswered', label: '未答', test: row => !row.answered },
    { value: 'flagged', label: '標記', test: row => row.flagged }
]);
export function createExamView(ctx) {
    const root = $('[data-view="exam"]');
    const spread = $('[data-spread]', root);
    const questionPage = $('[data-question]', root);
    const heading = $('[data-question-no]', root);
    const stem = $('[data-question-stem]', root);
    const answerArea = $('[data-answer-area]', root);
    const feedbackArea = $('[data-feedback-area]', root);
    const flagButton = $('[data-flag]', root);
    const prevButton = $('[data-prev]', root);
    const primaryButton = $('[data-primary]', root);
    const verdictLine = $('[data-verdict-line]', root);
    const timerText = $('[data-timer]', root);
    const timerToggle = $('[data-timer-toggle]', root);
    const submitDialog = $('#submit-dialog');
    const shortcutsDialog = $('#shortcuts-dialog');
    const cardSheet = $('#map-sheet');
    const heights = [trackHeight($('[data-exam-bar]', root), '--exam-bar-h'), trackHeight($('[data-exam-dock]', root), '--floor-h')];
    const cardState = { filter: 'all', range: 0 };
    const panelCard = createAnswerCard($('[data-card="panel"]', root), {
        name: 'panel',
        filters: CARD_FILTERS,
        state: cardState,
        onChange: renderCards,
        onSelect: index => goTo(index, { focusHeading: true })
    });
    const sheetCard = createAnswerCard($('[data-card="sheet"]', cardSheet), {
        name: 'sheet',
        filters: CARD_FILTERS,
        state: cardState,
        onChange: renderCards,
        onSelect: index => {
            cardSheet.close();
            goTo(index, { focusHeading: true });
        }
    });
    let session = null;
    let active = false;
    let resumedAt = 0;
    let timerId = 0;
    let saveTimer = 0;
    let checkedAt = -DOUBLE_PRESS_MS;
    function current() {
        return session.questions[session.currentIndex];
    }
    function lastIndex() {
        return session.questions.length - 1;
    }
    function elapsed() {
        return session.elapsedMs + (active ? Date.now() - resumedAt : 0);
    }
    function commitTime() {
        const now = Date.now();
        session.elapsedMs += now - resumedAt;
        resumedAt = now;
    }
    function persistNow() {
        clearTimeout(saveTimer);
        saveTimer = 0;
        if (ctx.session !== session) return;
        commitTime();
        ctx.saveProgress(session);
    }
    function persistSoon() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(persistNow, SAVE_DELAY_MS);
    }
    function isChecked(question) {
        return session.mode === 'practice' && isRevealed(session, question.key);
    }
    function gradeOf(question) {
        return isChecked(question) ? questionStatus(session, question) : null;
    }
    function renderCards() {
        const view = { gradeOf, currentIndex: session.currentIndex };
        panelCard.update(view);
        if (cardSheet.open) sheetCard.update(view);
    }
    function renderShortcutHint(question) {
        const hint = $('[data-shortcut-hint]', root);
        hint.hidden = !ctx.config.shortcuts;
        const parts = [];
        if (isChoice(question) && !isChecked(question)) {
            parts.push([h('kbd', { text: '1' }), ' 到 ', h('kbd', { text: String(question.options.length) }), ' 作答']);
        }
        parts.push([h('kbd', { text: 'Enter' }), canCheck(question) ? ' 核對' : ' 下一題'], [h('kbd', { text: 'F' }), ' 標記'], [h('kbd', { text: '?' }), ' 說明']);
        hint.replaceChildren(...parts.map(part => h('span', {}, part)));
    }
    function renderOptions(question) {
        const locked = isChecked(question);
        const multiple = question.type === 'multiple';
        const chosen = session.answers[question.key] ?? '';
        const fieldset = h('fieldset', { class: 'options', 'aria-labelledby': multiple ? 'question-stem options-hint' : 'question-stem' });
        if (multiple) fieldset.append(h('p', { class: 'options__hint', id: 'options-hint', text: '可以選多個，全部選對才算答對' }));
        question.options.forEach((_, index) => {
            const letter = optionLetter(index);
            const input = h('input', { class: 'sr-input', type: multiple ? 'checkbox' : 'radio', name: 'answer', value: letter });
            input.checked = chosen.includes(letter);
            input.disabled = locked;
            const bubble = h('span', { class: 'bubble' }, h('span', { text: letter }));
            const body = h('span', { class: 'option__body' }, optionContent(question, index));
            const option = h('label', { class: 'option' }, input, bubble, body);
            const verdict = locked ? optionVerdict(question, letter, chosen) : null;
            if (verdict) {
                const wrong = verdict.state === 'wrong';
                option.classList.add(`is-${verdict.state}`);
                if (wrong) bubble.append(icon('pen-circle', 'pen-circle'));
                body.append(h('span', { class: 'option__mark' }, icon(wrong ? 'x' : 'check'), verdict.text));
            }
            fieldset.append(option);
        });
        fieldset.addEventListener('change', event => chooseOption(question, event.target.value, { viaKey: false }));
        return fieldset;
    }
    function renderSaq(question) {
        const locked = isChecked(question);
        const textarea = h('textarea', { class: 'input', id: 'saq-input', rows: 5, maxlength: MAX_ANSWER_LENGTH, 'aria-describedby': 'question-stem' });
        textarea.value = session.answers[question.key] || '';
        textarea.readOnly = locked;
        textarea.addEventListener('input', () => {
            setAnswer(session, question, textarea.value);
            persistSoon();
            renderStatus();
        });
        return h('div', { class: 'saq' }, h('label', { class: 'saq__label', for: 'saq-input', text: locked ? '你的答案（已核對）' : '你的答案' }), textarea);
    }
    function canCheck(question) {
        return session.mode === 'practice' && !isRevealed(session, question.key) && isAnswered(question, session.answers[question.key]);
    }
    function checkAnswer() {
        const question = current();
        if (!canCheck(question)) return;
        reveal(session, question.key);
        checkedAt = performance.now();
        persistNow();
        renderQuestion({ focus: false });
        renderStatus();
        if (isChoice(question)) {
            announce(verdictOf(question).text);
            primaryButton.focus({ preventScroll: true });
            return;
        }
        announce('已顯示參考答案，請自評你的答案');
        const firstGrade = $('[data-grade]', feedbackArea);
        if (firstGrade) {
            firstGrade.focus();
        } else {
            primaryButton.focus({ preventScroll: true });
        }
    }
    function selfGradeControls(question) {
        const grade = session.selfGrades[question.key];
        const button = (value, label, iconName) => {
            const element = h('button', { class: 'btn btn--sm', type: 'button', 'aria-pressed': String(grade === value), dataset: { grade: value } }, icon(iconName), label);
            element.addEventListener('click', () => {
                setSelfGrade(session, question.key, grade === value ? null : value);
                persistNow();
                renderFeedback(question);
                renderStatus();
                $(`[data-grade="${value}"]`, feedbackArea).focus();
            });
            return element;
        };
        return h('div', { class: 'self-grade', role: 'group', 'aria-label': '自評' },
            h('span', { class: 'self-grade__prompt', text: '你的答案正確嗎？' }),
            button('correct', '我答對了', 'check'),
            button('wrong', '我答錯了', 'x'));
    }
    function renderFeedback(question) {
        feedbackArea.replaceChildren();
        if (!isChecked(question)) return;
        if (question.type === 'saq') {
            feedbackArea.append(h('div', { class: 'note' },
                h('h3', { class: 'note__title', text: '參考答案' }),
                h('p', { class: 'note__text', text: question.answer || '題庫沒有提供參考答案' })));
            if (shortAnswerGradeSource(session, question) !== 'auto') feedbackArea.append(selfGradeControls(question));
        }
        if (ctx.config.showExplanation && question.explanation) {
            feedbackArea.append(h('div', { class: 'note' },
                h('h3', { class: 'note__title', tabindex: -1, dataset: { explanation: '' }, text: '解析' }),
                h('p', { class: 'note__text', text: question.explanation })));
        }
    }
    function verdictOf(question) {
        const status = gradeOf(question);
        if (status === 'pending') return { tone: 'pending', iconName: 'info', text: '對照參考答案，自評這一題' };
        const correct = status === 'correct';
        const tone = correct ? 'correct' : 'wrong';
        const iconName = correct ? 'check' : 'x';
        if (isChoice(question)) return { tone, iconName, text: correct ? '答對了' : `答錯了，正確答案是 ${lettersText(question.answer)}` };
        if (shortAnswerGradeSource(session, question) === 'auto') return { tone, iconName, text: '與參考答案相符，判定為答對' };
        return { tone, iconName, text: correct ? '自評答對' : '自評答錯' };
    }
    function showExplanation() {
        const title = $('[data-explanation]', feedbackArea);
        title.focus({ preventScroll: true });
        title.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
    function renderVerdict(question) {
        const checked = isChecked(question);
        verdictLine.hidden = !checked;
        if (!checked) return;
        const { tone, iconName, text } = verdictOf(question);
        verdictLine.className = `exam-dock__verdict is-${tone}`;
        verdictLine.replaceChildren(icon(iconName), h('p', { text }));
        if ($('[data-explanation]', feedbackArea)) {
            verdictLine.append(h('button', { class: 'btn btn--quiet btn--sm', type: 'button', onclick: showExplanation }, '看解析'));
        }
    }
    function primaryAction(question) {
        if (canCheck(question)) return { run: checkAnswer, label: '核對答案', iconName: 'check', quiet: false };
        if (session.currentIndex === lastIndex()) return { run: openSubmit, label: '檢查並交卷', iconName: null, quiet: false };
        const skipping = session.mode === 'practice' && !isChecked(question);
        return {
            run: () => goTo(session.currentIndex + 1, { focusHeading: false }),
            label: skipping ? '先跳過' : '下一題',
            iconName: 'arrow-right',
            quiet: skipping
        };
    }
    function renderPrimary(question) {
        const { label, iconName, quiet } = primaryAction(question);
        primaryButton.classList.toggle('btn--primary', !quiet);
        primaryButton.replaceChildren(h('span', { text: label }));
        if (iconName) primaryButton.append(icon(iconName));
    }
    function renderQuestion({ focus }) {
        const question = current();
        const index = session.currentIndex;
        const total = session.questions.length;
        heading.replaceChildren(
            h('span', { class: 'visually-hidden', text: `第 ${index + 1} 題，共 ${total} 題` }),
            h('span', { 'aria-hidden': 'true', text: String(index + 1) }));
        $('[data-question-type]', root).textContent = TYPE_LABELS[question.type];
        flagButton.setAttribute('aria-pressed', String(isFlagged(session, question.key)));
        stem.replaceChildren(h('p', { id: 'question-stem', text: question.question }));
        const image = questionImage(question);
        if (image) stem.append(image);
        answerArea.replaceChildren(isChoice(question) ? renderOptions(question) : renderSaq(question));
        renderFeedback(question);
        if (index < lastIndex()) preloadImages(session.questions[index + 1]);
        prevButton.disabled = index === 0;
        spread.style.setProperty('--read', String((index + 1) / total));
        document.title = `第 ${index + 1} 題 · ${ctx.bankName(session.bankFile, session.bankTitle)} · 刷題喵`;
        if (focus) heading.focus();
    }
    function renderStatus() {
        const summary = summarize(session);
        const question = current();
        const answeredText = `已答 ${summary.answered} / ${summary.total}`;
        $('[data-answered-text]', root).textContent = answeredText;
        $('[data-exam-sub]', root).textContent = [session.label || MODE_LABELS[session.mode], answeredText].join('，');
        $('[data-dock-position]', root).textContent = `${session.currentIndex + 1} / ${summary.total}`;
        renderVerdict(question);
        renderPrimary(question);
        renderShortcutHint(question);
        renderCards();
    }
    function renderTimer() {
        timerText.textContent = formatClock(elapsed());
    }
    function renderTimerVisibility() {
        const visible = ctx.config.showTimer;
        timerText.hidden = !visible;
        $('[data-timer-icon="hide"]', root).toggleAttribute('hidden', !visible);
        $('[data-timer-icon="show"]', root).toggleAttribute('hidden', visible);
        $('[data-timer-action]', timerToggle).textContent = visible ? '，隱藏計時' : '已隱藏，顯示計時';
    }
    function chooseOption(question, letter, { viaKey }) {
        const value = question.type === 'multiple' ? toggleLetter(session.answers[question.key] ?? '', letter) : letter;
        if (!setAnswer(session, question, value)) return;
        persistNow();
        renderStatus();
        if (viaKey) announce(canCheck(question) ? `${selectionText(question, value)}，按 Enter 核對答案` : selectionText(question, value));
    }
    function selectByKey(question, letter) {
        const input = $(`input[name="answer"][value="${letter}"]`, answerArea);
        if (!input || input.disabled) return;
        input.checked = question.type === 'multiple' ? !input.checked : true;
        chooseOption(question, letter, { viaKey: true });
    }
    function turnPage(direction) {
        if (prefersReducedMotion()) return;
        const frames = [{ opacity: 0, transform: `translateX(${direction * TURN_OFFSET_PX}px)` }, { opacity: 1, transform: 'none' }];
        [stem, answerArea, feedbackArea].forEach(element => element.animate(frames, { duration: TURN_MS, easing: 'ease-out' }));
    }
    function goTo(index, { focusHeading }) {
        if (index < 0 || index > lastIndex() || index === session.currentIndex) {
            if (focusHeading) heading.focus();
            return;
        }
        const direction = index > session.currentIndex ? 1 : -1;
        const focusWasInQuestion = questionPage.contains(document.activeElement);
        const focusOnPrev = document.activeElement === prevButton;
        const moveFocus = focusHeading || focusWasInQuestion || (focusOnPrev && index === 0);
        session.currentIndex = index;
        cardState.range = rangeOf(index);
        persistSoon();
        renderQuestion({ focus: moveFocus });
        renderStatus();
        panelCard.revealRow(index);
        window.scrollTo({ top: 0 });
        turnPage(direction);
        if (!moveFocus) announce(`第 ${index + 1} 題，共 ${session.questions.length} 題`);
    }
    function toggleCurrentFlag() {
        const question = current();
        const flagged = toggleFlag(session, question.key);
        flagButton.setAttribute('aria-pressed', String(flagged));
        persistNow();
        renderStatus();
        announce(flagged ? `已標記第 ${session.currentIndex + 1} 題` : `已取消標記第 ${session.currentIndex + 1} 題`);
    }
    function openSubmit() {
        const summary = summarize(session);
        $('[data-submit-answered]', submitDialog).textContent = `${summary.answered} 題`;
        $('[data-submit-unanswered]', submitDialog).textContent = `${summary.unanswered} 題`;
        $('[data-submit-flagged]', submitDialog).textContent = `${summary.flagged} 題`;
        const notes = [summary.unanswered > 0 ? '未作答的題目以錯誤計分。' : '交卷後就不能再修改答案。'];
        if (summary.flagged > 0) notes.push('你還有標記的題目，可以先回去檢查。');
        $('[data-submit-note]', submitDialog).textContent = notes.join('');
        $('[data-submit-goto]', submitDialog).hidden = summary.unanswered === 0;
        submitDialog.returnValue = '';
        showModal(submitDialog);
    }
    function openCardSheet() {
        cardState.range = rangeOf(session.currentIndex);
        sheetCard.build(session, { graded: session.mode === 'practice' });
        showModal(cardSheet);
        renderCards();
        sheetCard.revealRow(session.currentIndex);
    }
    function finish() {
        persistNow();
        active = false;
        clearInterval(timerId);
        ctx.finishSession(session);
    }
    function runPrimary() {
        if (performance.now() - checkedAt < DOUBLE_PRESS_MS) return;
        primaryAction(current()).run();
    }
    function onKeydown(event) {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
        if (document.querySelector('dialog[open]') || isTextEntry(event.target)) return;
        const index = session.currentIndex;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            goTo(event.key === 'ArrowLeft' ? index - 1 : index + 1, { focusHeading: false });
            return;
        }
        if (event.key === 'Enter') {
            if (event.repeat) {
                event.preventDefault();
                return;
            }
            if (event.target.closest('button, a, summary')) return;
            event.preventDefault();
            if (canCheck(current())) {
                checkAnswer();
            } else {
                goTo(index + 1, { focusHeading: false });
            }
            return;
        }
        if (!ctx.config.shortcuts) return;
        if (/^[1-9]$/.test(event.key)) {
            const question = current();
            const optionIndex = Number(event.key) - 1;
            if (!isChoice(question) || optionIndex >= question.options.length) return;
            event.preventDefault();
            selectByKey(question, optionLetter(optionIndex));
        } else if (event.key === 'f' || event.key === 'F') {
            event.preventDefault();
            toggleCurrentFlag();
        } else if (event.key === '?') {
            event.preventDefault();
            showModal(shortcutsDialog);
        }
    }
    function onVisibilityChange() {
        if (active && document.visibilityState === 'hidden') persistNow();
    }
    function onPageHide() {
        if (active) persistNow();
    }
    prevButton.addEventListener('click', () => goTo(session.currentIndex - 1, { focusHeading: false }));
    primaryButton.addEventListener('click', runPrimary);
    flagButton.addEventListener('click', toggleCurrentFlag);
    $('[data-submit]', root).addEventListener('click', openSubmit);
    $('[data-leave]', root).addEventListener('click', () => ctx.leaveExam());
    $('[data-open-map]', root).addEventListener('click', openCardSheet);
    timerToggle.addEventListener('click', () => {
        ctx.config.showTimer = !ctx.config.showTimer;
        ctx.saveConfig();
        renderTimerVisibility();
    });
    submitDialog.addEventListener('close', () => {
        if (!active) return;
        if (submitDialog.returnValue === 'submit') {
            finish();
        } else if (submitDialog.returnValue === 'goto') {
            goTo(firstUnansweredIndex(session), { focusHeading: true });
        }
    });
    return {
        name: 'exam',
        focusTarget: () => heading,
        show() {
            session = ctx.session;
            active = true;
            resumedAt = Date.now();
            cardState.filter = 'all';
            cardState.range = rangeOf(session.currentIndex);
            $('[data-exam-bank]', root).textContent = ctx.bankName(session.bankFile, session.bankTitle);
            panelCard.build(session, { graded: session.mode === 'practice' });
            renderTimerVisibility();
            renderQuestion({ focus: false });
            renderStatus();
            renderTimer();
            panelCard.revealRow(session.currentIndex);
            timerId = setInterval(renderTimer, 1000);
            document.addEventListener('keydown', onKeydown);
            document.addEventListener('visibilitychange', onVisibilityChange);
            window.addEventListener('pagehide', onPageHide);
            heights.forEach(height => height.start());
        },
        hide() {
            const wasActive = active;
            if (wasActive) persistNow();
            active = false;
            clearInterval(timerId);
            clearTimeout(saveTimer);
            document.removeEventListener('keydown', onKeydown);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('pagehide', onPageHide);
            heights.forEach(height => height.stop());
            [submitDialog, cardSheet, shortcutsDialog].forEach(dialog => {
                if (dialog.open) dialog.close();
            });
            if (wasActive) ctx.notifyLeft(session);
        }
    };
}
