import { OPTION_REFERENCE } from './bank-lint.js';
const INDENT = 2;
export const MAX_LENGTH = 120;
const ENTITIES = { nbsp: ' ', lt: '<', gt: '>', quot: '"', amp: '&', laquo: '«', raquo: '»' };
export function squash(text) {
    return text.normalize('NFKC').replace(/\s+/g, '');
}
function identity({ question, options, answer }) {
    return JSON.stringify([question, options, answer]);
}
function serialize(raw, sample) {
    const text = JSON.stringify(raw, null, INDENT) + (sample.endsWith('\n') ? '\n' : '');
    return sample.includes('\r\n') ? text.replaceAll('\n', '\r\n') : text;
}
function isHttpsUrl(value) {
    return typeof value === 'string' && URL.canParse(value) && new URL(value).protocol === 'https:';
}
function findProblems(entry, own) {
    if (!own) return ['題庫裡沒有這一題'];
    const problems = [];
    if (identity(entry) !== identity(own)) problems.push('題目、選項或答案和題庫不同，請重新產生草稿');
    if (own.explanation) problems.push('題庫已經有解析，不會覆蓋');
    if (OPTION_REFERENCE.test(entry.explanation)) problems.push('解析寫死選項字母，請改寫成選項內容');
    const { length } = entry.explanation.trim();
    if (length > MAX_LENGTH) problems.push(`解析有 ${length} 字，請縮短到 ${MAX_LENGTH} 字以內`);
    if (!entry.sources?.length) problems.push('沒有來源，請補上來源或清空解析');
    entry.sources?.forEach(source => {
        if (!isHttpsUrl(source.url)) problems.push(`來源不是 https 網址：${source.url}`);
        if (!source.evidence?.trim()) problems.push(`來源沒有摘錄原文：${source.url}`);
    });
    return problems;
}
function positionOf(raw, id) {
    const position = raw.findIndex(question => String(question.id) === id);
    if (position < 0) throw new Error(`題庫裡沒有第 ${id} 題`);
    return position;
}
function toEntry({ id, question, image, options, optionImages, answer }) {
    return { id, question, image, options, optionImages, answer, explanation: '', sources: [] };
}
export function createDraft(raw, count, afterId) {
    return raw
        .slice(afterId === undefined ? 0 : positionOf(raw, afterId) + 1)
        .filter(question => !question.explanation)
        .slice(0, count)
        .map(toEntry);
}
export function pickDraft(raw, selectors) {
    const positions = new Set(selectors.flatMap(selector => {
        const [from, to = from] = selector.split('..').map(id => positionOf(raw, id));
        if (to < from) throw new Error(`題號範圍前後顛倒：${selector}`);
        return Array.from({ length: to - from + 1 }, (_, offset) => from + offset);
    }));
    const picked = raw.filter((_, position) => positions.has(position));
    const written = picked.filter(question => question.explanation).map(question => question.id);
    if (written.length > 0) throw new Error(`第 ${written.join('、')} 題已經有解析，要改寫請先從題庫刪掉該題的 explanation 與 sources`);
    return picked.map(toEntry);
}
export function filledEntries(draft) {
    return draft.filter(entry => entry.explanation.trim());
}
export function reviewDraft(raw, entries) {
    const byId = new Map(raw.map(question => [question.id, question]));
    const seen = new Set();
    return entries.flatMap(entry => {
        const problems = findProblems(entry, byId.get(entry.id));
        if (seen.has(entry.id)) problems.push('草稿裡重複出現');
        seen.add(entry.id);
        return problems.map(problem => `第 ${entry.id} 題：${problem}`);
    });
}
export function applyDraft(text, entries) {
    const raw = JSON.parse(text);
    if (serialize(raw, text) !== text) throw new Error('題庫檔不是兩格縮排的標準格式，寫回會改到其他行');
    const byId = new Map(entries.map(entry => [entry.id, entry]));
    return serialize(raw.map(question => {
        const entry = byId.get(question.id);
        if (!entry) return question;
        return { ...question, explanation: entry.explanation.trim(), sources: [...new Set(entry.sources.map(source => source.url))] };
    }), text);
}
function decodeEntities(text) {
    return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (entity, hex, decimal, name) => {
        if (name) return ENTITIES[name] ?? entity;
        return String.fromCodePoint(hex ? parseInt(hex, 16) : Number(decimal));
    });
}
export function pageHasEvidence(html, evidence) {
    return squash(decodeEntities(html.replace(/<[^>]*>/g, ' '))).includes(squash(evidence));
}
