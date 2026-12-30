import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { REPORT_HEADING } from './minimize-comments.js';
import { postReport } from './post-report.js';

const repo = { owner: 'octo', repo: 'hello' };
const report = `${REPORT_HEADING} - 1 of 1 lines covered\n\n### src\n`;
const now = new Date('2026-12-30T00:56:09.513Z');
const expectedBody = `${REPORT_HEADING} - 1 of 1 lines covered\n\n_Last updated: 2026-12-30 00:56 UTC_\n\n### src\n`;
const AUTHOR = 'some-token-owner';

function createOctokit({ failCreate = false } = {}) {
    const events = [];
    const listComments = () => {};
    return {
        events,
        rest: {
            issues: {
                listComments,
                createComment: async params => {
                    events.push({ type: 'createComment', params });
                    if (failCreate) throw new Error('create failed');
                    return { data: { id: 50, node_id: 'node-50', user: { login: AUTHOR }, body: params.body } };
                }
            },
            repos: {
                createCommitComment: async params => { events.push({ type: 'createCommitComment', params }); }
            }
        },
        paginate: async () => {
            events.push({ type: 'list' });
            return [
                { id: 10, node_id: 'node-10', user: { login: AUTHOR }, body: report },
                { id: 11, node_id: 'node-11', user: { login: 'someone' }, body: report },
                { id: 50, node_id: 'node-50', user: { login: AUTHOR }, body: expectedBody }
            ];
        },
        graphql: async (_query, variables) => {
            events.push({ type: 'minimize', id: variables.subjectId });
            return {};
        }
    };
}

describe('postReport', () => {
    it('posts the timestamped report, then hides older reports by the same author on a pull request', async () => {
        const octokit = createOctokit();
        await postReport(octokit, { repo, sha: 'abc', payload: { pull_request: { number: 5 } } }, report, now);

        assert.deepStrictEqual(octokit.events.map(e => e.type), ['createComment', 'list', 'minimize']);
        assert.deepStrictEqual(octokit.events[0].params, { ...repo, issue_number: 5, body: expectedBody });
        assert.strictEqual(octokit.events[2].id, 'node-10');
    });

    it('does not hide anything when posting the new comment fails', async () => {
        const octokit = createOctokit({ failCreate: true });
        await assert.rejects(postReport(octokit, { repo, sha: 'abc', payload: { pull_request: { number: 5 } } }, report, now));

        assert.deepStrictEqual(octokit.events.map(e => e.type), ['createComment']);
    });

    it('posts a timestamped commit comment and hides nothing when not running on a pull request', async () => {
        const octokit = createOctokit();
        await postReport(octokit, { repo, sha: 'abc', payload: {} }, report, now);

        assert.deepStrictEqual(octokit.events.map(e => e.type), ['createCommitComment']);
        assert.deepStrictEqual(octokit.events[0].params, { ...repo, commit_sha: 'abc', body: expectedBody });
    });

    it('defaults the timestamp to the current time', async () => {
        const octokit = createOctokit();
        await postReport(octokit, { repo, sha: 'abc', payload: {} }, report);

        assert.match(octokit.events[0].params.body, /\n\n_Last updated: \d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC_\n\n/);
    });
});
