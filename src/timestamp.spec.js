import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { REPORT_HEADING } from './minimize-comments.js';
import { addTimestamp, formatTimestamp } from './timestamp.js';

const date = new Date('2026-12-30T00:56:09.513Z');

describe('formatTimestamp', () => {
    it('formats the date as a UTC timestamp to the minute', () => {
        assert.strictEqual(formatTimestamp(date), '2026-12-30 00:56 UTC');
    });

    it('uses UTC regardless of the local time zone offset', () => {
        assert.strictEqual(formatTimestamp(new Date('2026-07-04T23:59:59-06:00')), '2026-07-05 05:59 UTC');
    });
});

describe('addTimestamp', () => {
    it('places the timestamp directly beneath the heading line', () => {
        const body = `${REPORT_HEADING} - 1 of 2 lines covered ( :no_entry: 50.00%)\n\n### src - 1 of 2\n`;
        assert.strictEqual(
            addTimestamp(body, date),
            `${REPORT_HEADING} - 1 of 2 lines covered ( :no_entry: 50.00%)\n\n_Last updated: 2026-12-30 00:56 UTC_\n\n### src - 1 of 2\n`
        );
    });

    it('keeps the report heading as the first line so it is still recognizable', () => {
        const result = addTimestamp(`${REPORT_HEADING} - 1 of 1\n\nbody`, date);
        assert.ok(result.startsWith(REPORT_HEADING));
    });

    it('does not add extra blank lines when the body already has one after the heading', () => {
        const result = addTimestamp(`${REPORT_HEADING}\n\n\n\nbody`, date);
        assert.strictEqual(result, `${REPORT_HEADING}\n\n_Last updated: 2026-12-30 00:56 UTC_\n\nbody`);
    });

    it('handles the empty report, which has only a heading and trailing newlines', () => {
        const result = addTimestamp(`${REPORT_HEADING} - 0 of 0 lines covered ( :no_entry: 0.00%) \n\n`, date);
        assert.strictEqual(
            result,
            `${REPORT_HEADING} - 0 of 0 lines covered ( :no_entry: 0.00%)\n\n_Last updated: 2026-12-30 00:56 UTC_\n`
        );
    });

    it('handles a single-line body', () => {
        assert.strictEqual(addTimestamp(REPORT_HEADING, date), `${REPORT_HEADING}\n\n_Last updated: 2026-12-30 00:56 UTC_\n`);
    });
});
