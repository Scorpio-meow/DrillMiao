const SPINE_COLORS = 8;
function seriesOf(bank) {
    return bank.shortTitle.split(' · ')[0];
}
export function spineClass(catalog, file) {
    const bank = catalog.byFile.get(file);
    if (!bank) return 'spine-none';
    const series = [...new Set(catalog.banks.map(seriesOf))];
    return `spine-${(series.indexOf(seriesOf(bank)) % SPINE_COLORS) + 1}`;
}
