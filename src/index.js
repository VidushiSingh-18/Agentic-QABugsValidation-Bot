const path = require("path");
require("dotenv").config({ 
  path: path.join(__dirname, "../.env"),
  override: true  // ← THIS is the fix — forces reload even if already set
});

const { getQAReadyIssues, transitionIssue, addCommentWithScreenshot } = require("./jira-agent");
const { generateTestCases } = require("./test-generator");
const { runTestCase } = require("./playwright-runner");
const { log } = require("./utils");

// Quick sanity check
console.log("[STARTUP] OpenAI key:", process.env.OPENAI_API_KEY?.substring(0, 15))


async function runQABot() {
  log(`QA Bot started for project: ${process.env.JIRA_PROJECT_KEY}`);

  const issues = await getQAReadyIssues();
  log(`Found ${issues.length} QA-Ready issues in ${process.env.JIRA_PROJECT_KEY}`);

  for (const issue of issues) {
    const issueKey = issue.key;
    log(`Processing: ${issueKey} — ${issue.fields.summary}`);

    try {
      await transitionIssue(issueKey, "AI Testing");

      const testCases = await generateTestCases(issue);
      log(`  Generated ${testCases.length} test cases for ${issueKey}`);

      let overallPassed = true;
      let lastScreenshot = null;

      for (const tc of testCases) {
        log(`  Running: ${tc.testCaseId} — ${tc.title}`);
        const result = await runTestCase(tc, issueKey);
        log(`  Result: ${result.status}`);
        lastScreenshot = result.screenshotPath;
        if (!result.passed) overallPassed = false;
      }

      const finalStatus = overallPassed ? "AI Verified-Pass" : "AI Verified-Fail";
      await transitionIssue(issueKey, finalStatus);

      if (lastScreenshot) {
        await addCommentWithScreenshot(issueKey, finalStatus, lastScreenshot);
      }

      log(`  ${issueKey} marked: ${finalStatus}`);
    } catch (err) {
      log(`  ERROR on ${issueKey}: ${err.message}`, "error");
      // Rollback to Ready for QA for retry on next run
      try {
        await transitionIssue(issueKey, process.env.JIRA_QA_STATUS);
        log(`  Rolled back ${issueKey} → "${process.env.JIRA_QA_STATUS}"`, "warn");
      } catch (rb) {
        log(`  Rollback failed: ${rb.message}`, "error");
      }
    }
  }

  log("QA Bot run complete.");
}

if (require.main === module) {
  runQABot();
}

module.exports = { runQABot };