import { h } from './dom.js';
import { questionImageUrl } from './bank.js';
export function questionImage(question) {
    if (!question.image) return null;
    return h('img', { class: 'question-image', src: questionImageUrl(question.image.file), alt: question.image.alt });
}
export function optionContent(question, index) {
    if (!question.optionImages) return h('span', { class: 'option__text', text: question.options[index] });
    return h('img', { class: 'question-image', src: questionImageUrl(question.optionImages[index]), alt: question.options[index] });
}
export function preloadImages({ image, optionImages = [] }) {
    [...(image ? [image.file] : []), ...optionImages].forEach(file => {
        new Image().src = questionImageUrl(file);
    });
}
