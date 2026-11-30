/** Responsive percentage stored on the figure; arbitrary CSS never enters saved notes. */
export function noteImageWidth(value: unknown): number | null {
    if (value === null || value === undefined || value === '') return null;
    const width = Number(value);
    return Number.isFinite(width) && width >= 15 && width <= 100 ? Math.round(width * 100) / 100 : null;
}
