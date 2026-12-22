const SAQ_TYPES = new Set(['saq', 'sqa', 'short']);
const CHOICE_TYPES = new Set(['single', 'multiple']);
export const TYPE_LABELS = Object.freeze({ single: '單選', multiple: '複選', saq: '簡答' });
const OPTION_LETTERS = 'ABCDEFGHIJ';
const IMAGE_FILE_PATTERN = /^[a-z0-9][a-z0-9-]*\.webp$/;
export const MAX_OPTIONS = OPTION_LETTERS.length;
export function optionLetter(index) {
    return OPTION_LETTERS[index];
}
export function letterIndex(letter) {
    return OPTION_LETTERS.indexOf(letter);
}
export function isChoice(question) {
    return CHOICE_TYPES.has(question.type);
}
export function isLetterSet(value, optionCount) {
    return typeof value === 'string' && value !== '' && [...value].every((letter, position) => {
        const index = letterIndex(letter);
        return index >= 0 && index < optionCount && (position === 0 || letter > value[position - 1]);
    });
}
export function isValidAnswerKey({ type, options, answer }) {
    return isLetterSet(answer, options.length) && (type === 'multiple') === (answer.length > 1);
}
function resolveType(raw) {
    const declared = typeof raw.type === 'string' ? raw.type.trim().toLowerCase() : '';
    if (SAQ_TYPES.has(declared)) return 'saq';
    if (declared && !CHOICE_TYPES.has(declared)) return null;
    if (declared === 'multiple') return Array.isArray(raw.options) ? declared : null;
    return Array.isArray(raw.options) && raw.options.length > 0 ? 'single' : 'saq';
}
// 只移除與選項位置相符的字母前綴（例如第 2 個選項的「B.」），避免把以 A–D 開頭的內文誤刪。
function stripOptionPrefix(text, index) {
    const prefix = new RegExp(`^${optionLetter(index)}\\s*[.．、:：)）]\\s*`);
    return text.replace(prefix, '').trim();
}
function asText(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function isImageFile(file) {
    return typeof file === 'string' && IMAGE_FILE_PATTERN.test(file);
}
export function questionImageUrl(file) {
    return `json/images/${file}`;
}
export function hasValidImages({ image, optionImages, options }) {
    if (image !== undefined && !(isImageFile(image?.file) && asText(image.alt))) return false;
    return optionImages === undefined || (
        Array.isArray(optionImages) &&
        optionImages.length === options?.length &&
        optionImages.every(isImageFile)
    );
}
export function normalizeQuestions(rawQuestions) {
    if (!Array.isArray(rawQuestions)) {
        throw new TypeError('題庫必須是陣列格式');
    }
    const questions = [];
    const warnings = [];
    rawQuestions.forEach((raw, index) => {
        const label = `第 ${index + 1} 題`;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
            warnings.push(`${label}：格式不是物件`);
            return;
        }
        const type = resolveType(raw);
        if (!type) {
            warnings.push(`${label}：不支援的題型「${raw.type}」`);
            return;
        }
        const question = asText(raw.question);
        if (!question) {
            warnings.push(`${label}：缺少題目內容`);
            return;
        }
        if (!hasValidImages(raw)) {
            warnings.push(`${label}：圖片設定不正確`);
            return;
        }
        const base = {
            key: `q${index}`,
            id: typeof raw.id === 'number' || typeof raw.id === 'string' ? raw.id : null,
            type,
            question,
            explanation: asText(raw.explanation),
            ...(raw.image && { image: { file: raw.image.file, alt: asText(raw.image.alt) } })
        };
        if (type === 'saq') {
            questions.push({ ...base, options: [], answer: asText(raw.answer) });
            return;
        }
        if (raw.options.length > MAX_OPTIONS || raw.options.some(option => typeof option !== 'string' || !option.trim())) {
            warnings.push(`${label}：選項格式不正確`);
            return;
        }
        const options = raw.options.map((option, optionIndex) => stripOptionPrefix(option.trim(), optionIndex));
        const answer = [...asText(raw.answer).toUpperCase()].sort().join('');
        if (!isValidAnswerKey({ type, options, answer })) {
            warnings.push(`${label}：正確答案「${raw.answer}」不符合${TYPE_LABELS[type]}題的格式或選項範圍`);
            return;
        }
        questions.push({ ...base, options, answer, ...(raw.optionImages && { optionImages: [...raw.optionImages] }) });
    });
    return { questions, warnings };
}
export function summarizeQuestions(questions) {
    return {
        questionCount: questions.length,
        typeCounts: {
            single: questions.filter(question => question.type === 'single').length,
            multiple: questions.filter(question => question.type === 'multiple').length,
            saq: questions.filter(question => question.type === 'saq').length
        },
        explanationCount: questions.filter(question => question.explanation).length
    };
}
export async function fetchBankQuestions(url, fetchImpl) {
    const response = await fetchImpl(url).catch(() => {
        throw new Error('無法連線到伺服器，請檢查網路連線');
    });
    if (!response.ok) {
        throw new Error(`伺服器回應 HTTP ${response.status}`);
    }
    const raw = await response.json().catch(() => {
        throw new Error('題庫檔案不是有效的 JSON');
    });
    const result = normalizeQuestions(raw);
    if (result.questions.length === 0) {
        throw new Error('題庫中沒有可用的題目');
    }
    return result;
}