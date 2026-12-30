import { getInput, setFailed } from '@actions/core';
import { context, getOctokit } from '@actions/github';
import fs from 'fs';
import { CoverageReport } from './coverage-report.js';
import { postReport } from './post-report.js';

async function run() {
    try {
        const lcovInfo = fs.readFileSync(getInput('coverage_file', { required: true }), 'utf8');
        const coverageReport = new CoverageReport();
        coverageReport.parse(lcovInfo);
        const body = coverageReport.generateReport();

        const octokit = getOctokit(getInput('github_token', { required: true }));
        await postReport(octokit, context, body);
    } catch (error) {
        setFailed(`Action failed with error ${error}`);
    }
}

run();
