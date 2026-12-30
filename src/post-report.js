import { minimizePreviousReports } from './minimize-comments.js';
import { addTimestamp } from './timestamp.js';

/**
 * Posts the coverage report with a "Last updated" timestamp beneath its heading. On a pull
 * request, the new report is added as a PR comment and then earlier reports by the same author
 * are hidden as outdated. For any other event, the report is added as a commit comment and no
 * comments are hidden.
 *
 * @param {object} octokit - An authenticated Octokit instance.
 * @param {{ repo: { owner: string, repo: string }, sha: string, payload: { pull_request?: { number: number } } }} context
 * @param {string} report - The Markdown report.
 * @param {Date} [now] - The time shown in the timestamp. Defaults to the current time.
 * @returns {Promise<void>}
 */
export async function postReport(octokit, context, report, now = new Date()) {
    const body = addTimestamp(report, now);
    const prNumber = context.payload.pull_request?.number;
    if (prNumber) {
        const { data: newComment } = await octokit.rest.issues.createComment({
            ...context.repo,
            issue_number: prNumber,
            body
        });
        await minimizePreviousReports(octokit, context.repo, prNumber, newComment);
    } else {
        await octokit.rest.repos.createCommitComment({
            ...context.repo,
            commit_sha: context.sha,
            body
        });
    }
}
