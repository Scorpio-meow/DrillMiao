import { optionLetter } from '../js/bank.js';
const BANK_FILE = /^WDA_(\d{5})_.*?(?:_([ABC]))?\.json$/;
const LEVEL_CODES = { A: '1', B: '2', C: '3' };
const UNGRADED = '0';
const PAGE_FOOTER = /^\s*Page \d+ of \d+\s*$/;
const SECTION_TITLE = /工作項目\s*(\d{2})：/;
const QUESTION_START = /^\s*(\d+)\.\s*\(([1-9]+)\)\s*(.*)$/;
const OPTION_MARK = /[①-⑨]/;
const LAYOUT_MARK = /[＿_。]/g;
const MOVED_TAIL = '＿＿＿';
export function officialQuery(file) {
    const match = BANK_FILE.exec(file);
    return match && { profession: match[1], level: match[2] ? LEVEL_CODES[match[2]] : UNGRADED };
}
function readField(text, pattern, name) {
    const match = pattern.exec(text);
    if (!match) throw new Error(`官方 PDF 找不到「${name}」，版面可能已經改變`);
    return match.slice(1).join('/');
}
function toQuestion({ section, number, answer, lines }) {
    const [question, ...options] = lines.join('\n').split(OPTION_MARK).map(part => part.trim());
    return {
        section,
        number,
        question,
        options,
        answer: [...answer].map(digit => optionLetter(Number(digit) - 1)).join('')
    };
}
export function parseOfficialText(text) {
    const found = [];
    let section = '';
    text.split(/[\n\f]/).forEach(line => {
        if (PAGE_FOOTER.test(line)) return;
        const title = SECTION_TITLE.exec(line);
        if (title) {
            section = title[1];
            return;
        }
        const last = found.at(-1);
        const start = QUESTION_START.exec(line);
        const expected = last?.section === section ? last.number + 1 : 1;
        if (section && start && Number(start[1]) === expected) {
            found.push({ section, number: expected, answer: start[2], lines: [start[3]] });
        } else if (last?.section === section) {
            last.lines.push(line);
        }
    });
    const compactText = text.replace(/\s+/g, '');
    const singleSection = new Set(found.map(question => question.section)).size === 1;
    return {
        version: readField(compactText, /版次編號:(V\d+)/, '版次編號'),
        effective: readField(compactText, /自(\d+)年(\d+)月(\d+)日起報檢者適用/, '適用日期'),
        questions: found.map(toQuestion).map(({ section: part, number, ...rest }) => ({
            id: singleSection ? String(number) : `${part}-${number}`,
            ...rest
        }))
    };
}
export function newestOfficial(documents) {
    return documents.toSorted((a, b) => b.effective.localeCompare(a.effective) || b.version.localeCompare(a.version))[0];
}
function compact(text) {
    return text.normalize('NFKC').replace(/\s+/g, '').replace(LAYOUT_MARK, '');
}
function toKey(question, options) {
    return JSON.stringify([compact(question), ...options.map(compact)]);
}
function bankKeys({ question, options, optionImages }) {
    if (optionImages) return [toKey(question, options.map(() => ''))];
    const keys = [toKey(question, options)];
    const [stem, tail] = question.split(MOVED_TAIL);
    if (tail) keys.push(toKey(stem, options.with(-1, options.at(-1) + tail)));
    return keys;
}
export function compareQuestions(official, bank) {
    const byKey = new Map(bank.flatMap(question => bankKeys(question).map(key => [key, question])));
    const byId = new Map(bank.map(question => [String(question.id), question]));
    const sameContent = new Map(official
        .map(question => [question, byKey.get(toKey(question.question, question.options))])
        .filter(([, own]) => own));
    const matched = new Set(sameContent.values());
    const pairs = official.map(question => {
        const sameId = byId.get(question.id);
        return { question, own: sameContent.get(question) ?? (matched.has(sameId) ? undefined : sameId) };
    });
    const known = new Set(pairs.map(pair => pair.own));
    const shared = pairs.filter(pair => pair.own);
    return {
        added: pairs.filter(pair => !pair.own),
        removed: bank.filter(question => !known.has(question)).map(own => ({ own })),
        moved: shared.filter(({ question, own }) => question.id !== String(own.id)),
        answer: shared.filter(({ question, own }) => question.answer !== own.answer),
        text: shared.filter(({ question }) => !sameContent.has(question))
    };
}
