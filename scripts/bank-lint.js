import { isChoice, letterIndex } from '../js/bank.js';
import { DEFAULT_CONFIG } from '../js/storage.js';
const SIMILAR_STEM_RATIO = 0.8;
const MISPLACED_TEXT = /何者[^，。？?﹖]{0,12}(?:正確|錯誤|有誤)(?![的之性\s，、。：:；;（(])[^？?﹖]+$/;
const CUT_OPTION = /[，、（(]$/;
export const OPTION_REFERENCE = /選項\s*[（(]?[A-J](?![A-Za-z])|故選\s*[A-J](?![A-Za-z])|故\s*[A-J]\s*(?:敘述|描述|錯誤|正確|為|不)|答案(?:為|是)\s*[A-J](?![A-Za-z])/;
function label(question) {
    return question.id === null ? `第 ${Number(question.key.slice(1)) + 1} 題` : String(question.id);
}
function squash(text) {
    return text.normalize('NFKC').replace(/\s+/g, '');
}
function compact(text) {
    return squash(text).toLowerCase();
}
function optionsKey(question) {
    return JSON.stringify(question.options.map(compact).sort());
}
function contentKey(question) {
    return JSON.stringify([compact(question.question), optionsKey(question)]);
}
function answerText(question) {
    return [...question.answer].map(letter => compact(question.options[letterIndex(letter)])).sort();
}
function repeatedGroups(questions, keyOf) {
    return [...Map.groupBy(questions, keyOf).values()].filter(group => group.length > 1);
}
function bigrams(text) {
    const grams = new Set();
    for (let i = 0; i < text.length - 1; i++) grams.add(text.slice(i, i + 2));
    return grams;
}
function similarity(a, b) {
    const shared = [...a].filter(gram => b.has(gram)).length;
    return shared / (a.size + b.size - shared);
}
function similarPairs(questions) {
    return repeatedGroups(questions, question => JSON.stringify([optionsKey(question), answerText(question)])).flatMap(group => {
        const stems = group.map(question => bigrams(compact(question.question)));
        return group.flatMap((first, i) => group.slice(i + 1)
            .filter((second, offset) => contentKey(first) !== contentKey(second) &&
                similarity(stems[i], stems[i + 1 + offset]) >= SIMILAR_STEM_RATIO)
            .map(second => [first, second]));
    });
}
function groupLabels(groups) {
    return groups.map(group => group.map(label).join('／'));
}
export function lintQuestions(questions) {
    const choices = questions.filter(isChoice);
    const errors = [];
    const warnings = [];
    const report = (target, message, unit, labels) => {
        if (labels.length > 0) target.push(`${message}（${labels.length} ${unit}）：${labels.join('、')}`);
    };
    report(errors, '缺少題號', '題', questions.filter(question => question.id === null).map(label));
    report(errors, '題號重複', '組', groupLabels(repeatedGroups(questions.filter(question => question.id !== null), label)));
    report(errors, '題目與選項完全相同', '組', groupLabels(repeatedGroups(questions, contentKey)));
    report(warnings, '選項重複', '題', choices
        .filter(question => new Set(question.options.map(squash)).size < question.options.length)
        .map(label));
    report(warnings, '疑似選項文字被截斷或併入題幹', '題', choices
        .filter(question => MISPLACED_TEXT.test(question.question) || question.options.some(option => CUT_OPTION.test(option)))
        .map(label));
    report(warnings, '題幹相似且選項與答案相同', '組', groupLabels(similarPairs(choices)));
    report(warnings, '解析寫死選項字母，開啟隨機選項後會對不上', '題', choices
        .filter(question => OPTION_REFERENCE.test(question.explanation))
        .map(label));
    Map.groupBy(choices, question => question.answer).forEach((group, letter) => {
        const score = Math.round((group.length / questions.length) * 100);
        if (score >= DEFAULT_CONFIG.passingScore) {
            warnings.push(`正解集中在 ${letter}（${group.length}/${questions.length} 題），全部選 ${letter} 就有 ${score} 分`);
        }
    });
    return { errors, warnings };
}
