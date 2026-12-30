/**
 * Formats a date as a compact, unambiguous UTC timestamp, e.g. `2026-12-30 00:56 UTC`.
 *
 * @param {Date} date
 * @returns {string}
 */
export function formatTimestamp(date) {
    return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

/**
 * Inserts a "Last updated" line directly beneath the report's heading line.
 * The heading stays the first line of the comment, so the report can still be recognized
 * by its heading when later reports hide it as outdated.
 *
 * @param {string} body - The Markdown report, whose first line is the heading.
 * @param {Date} [date] - The time to display. Defaults to now.
 * @returns {string}
 */
export function addTimestamp(body, date = new Date()) {
    const stamp = `_Last updated: ${formatTimestamp(date)}_`;
    const newlineIndex = body.indexOf('\n');
    if (newlineIndex === -1) {
        return `${body.trimEnd()}\n\n${stamp}\n`;
    }

    const heading = body.slice(0, newlineIndex).trimEnd();
    const rest = body.slice(newlineIndex + 1).replace(/^\n+/, '');
    return rest === ''
        ? `${heading}\n\n${stamp}\n`
        : `${heading}\n\n${stamp}\n\n${rest}`;
}
