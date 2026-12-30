import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { REPORT_HEADING, isPreviousReport, minimizePreviousReports } from './minimize-comments.js';

const repo = { owner: 'octo', repo: 'hello' };
const BOT = 'github-actions[bot]';
const newComment = { id: 100, node_id: 'node-100', user: { login: BOT } };

function comment(id, { login = BOT, body = `${REPORT_HEADING} - 1 of 1 lines covered` } = {}) {
    return { id, node_id: `node-${id}`, user: login === null ? null : { login }, body };
}

function createOctokit(comments, { failGraphqlFor = [], failList = false } = {}) {
    const calls = { list: [], minimize: [] };
    const listComments = () => {};
    return {
        calls,
        rest: { issues: { listComments } },
        paginate: async (fn, params) => {
            assert.strictEqual(fn, listComments);
            calls.list.push(params);
            if (failList) throw new Error('list failed');
            return comments;
        },
        graphql: async (query, variables) => {
            calls.minimize.push({ query, variables });
            if (failGraphqlFor.includes(variables.subjectId)) throw new Error('graphql failed');
            return {};
        }
    };
}

describe('isPreviousReport', () => {
    it('matches an older comment from the same author that starts with the report heading', () => {
        assert.strictEqual(isPreviousReport(comment(1), newComment), true);
    });

    it('matches regardless of the token type, since the author comes from the new comment', () => {
        assert.strictEqual(isPreviousReport(comment(1, { login: 'octocat' }), { id: 100, user: { login: 'octocat' } }), true);
    });

    it('rejects the heading from a different author', () => {
        assert.strictEqual(isPreviousReport(comment(1, { login: 'someone' }), newComment), false);
    });

    it('rejects an older comment from the same author with a different heading', () => {
        assert.strictEqual(isPreviousReport(comment(1, { body: '## Something else' }), newComment), false);
    });

    it('rejects a comment that only mentions the heading later in the body', () => {
        assert.strictEqual(isPreviousReport(comment(1, { body: `intro\n${REPORT_HEADING}` }), newComment), false);
    });

    it('rejects the new comment itself', () => {
        assert.strictEqual(isPreviousReport(comment(100), newComment), false);
    });

    it('rejects a newer comment, such as a report from a concurrent run', () => {
        assert.strictEqual(isPreviousReport(comment(101), newComment), false);
    });

    it('handles a missing user or body', () => {
        assert.strictEqual(isPreviousReport(comment(1, { login: null }), newComment), false);
        assert.strictEqual(isPreviousReport({ id: 1, user: { login: BOT }, body: null }, newComment), false);
    });

    it('rejects everything when the new comment has no author', () => {
        assert.strictEqual(isPreviousReport(comment(1), { id: 100, user: null }), false);
    });
});

describe('minimizePreviousReports', () => {
    it('lists comments for the given pull request', async () => {
        const octokit = createOctokit([]);
        await minimizePreviousReports(octokit, repo, 7, newComment);
        assert.deepStrictEqual(octokit.calls.list, [{ ...repo, issue_number: 7, per_page: 100 }]);
    });

    it('hides only older reports by the same author, never the new comment', async () => {
        const octokit = createOctokit([
            comment(1),
            comment(2, { login: 'someone' }),
            comment(3, { body: 'LGTM' }),
            comment(4),
            comment(100),
            comment(101)
        ]);
        await minimizePreviousReports(octokit, repo, 7, newComment);
        assert.deepStrictEqual(octokit.calls.minimize.map(c => c.variables.subjectId), ['node-1', 'node-4']);
        assert.ok(octokit.calls.minimize.every(c => c.query.includes('minimizeComment') && c.query.includes('OUTDATED')));
    });

    it('filters by the author of the new comment, not a fixed account', async () => {
        const octokit = createOctokit([comment(1), comment(2, { login: 'octocat' })]);
        await minimizePreviousReports(octokit, repo, 7, { id: 100, user: { login: 'octocat' } });
        assert.deepStrictEqual(octokit.calls.minimize.map(c => c.variables.subjectId), ['node-2']);
    });

    it('does nothing when there are no previous reports', async () => {
        const octokit = createOctokit([comment(1, { login: 'someone' }), comment(100)]);
        await minimizePreviousReports(octokit, repo, 7, newComment);
        assert.strictEqual(octokit.calls.minimize.length, 0);
    });

    it('hides nothing when the author of the new comment is unknown', async () => {
        const octokit = createOctokit([comment(1)]);
        await assert.doesNotReject(minimizePreviousReports(octokit, repo, 7, { id: 100 }));
        await assert.doesNotReject(minimizePreviousReports(octokit, repo, 7, undefined));
        assert.strictEqual(octokit.calls.list.length, 0);
        assert.strictEqual(octokit.calls.minimize.length, 0);
    });

    it('continues hiding after a single comment fails', async () => {
        const octokit = createOctokit([comment(1), comment(2), comment(3)], { failGraphqlFor: ['node-2'] });
        await assert.doesNotReject(minimizePreviousReports(octokit, repo, 7, newComment));
        assert.deepStrictEqual(octokit.calls.minimize.map(c => c.variables.subjectId), ['node-1', 'node-2', 'node-3']);
    });

    it('does not throw when listing comments fails', async () => {
        const octokit = createOctokit([], { failList: true });
        await assert.doesNotReject(minimizePreviousReports(octokit, repo, 7, newComment));
        assert.strictEqual(octokit.calls.minimize.length, 0);
    });
});
