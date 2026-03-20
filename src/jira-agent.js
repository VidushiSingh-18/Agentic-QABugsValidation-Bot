require("dotenv").config();
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const FormData = require("form-data");

const jiraHeaders = {
  Authorization: `Basic ${Buffer.from(
    `${process.env.JIRA_EMAIL}:${process.env.JIRA_API_TOKEN}`
  ).toString("base64")}`,
  "Content-Type": "application/json",
};

// Map our bot status names → your actual Jira transition names
const STATUS_MAP = {
  "AI Testing":       "In Progress",   // bot picks it up → In Progress
  "AI Verified-Pass": "Done",          // all tests pass  → Done
  "AI Verified-Fail": "In Progress",   // tests fail      → back to In Progress
};

async function getQAReadyIssues() {
  const response = await axios.post(
    `${process.env.JIRA_BASE_URL}/rest/api/3/search/jql`,
    {
      jql: `project = ${process.env.JIRA_PROJECT_KEY} AND status = "${process.env.JIRA_QA_STATUS}" ORDER BY created DESC`,
      maxResults: 50,
      fields: ["summary", "description", "status", "assignee", "priority"],
    },
    { headers: jiraHeaders }
  );
  return response.data.issues;
}

async function transitionIssue(issueKey, botStatusName) {
  // Translate bot status → real Jira transition name
  const jiraTransitionName = STATUS_MAP[botStatusName] || botStatusName;

  const transRes = await axios.get(
    `${process.env.JIRA_BASE_URL}/rest/api/3/issue/${issueKey}/transitions`,
    { headers: jiraHeaders }
  );

  const transition = transRes.data.transitions.find(
    (t) => t.name.toLowerCase() === jiraTransitionName.toLowerCase()
  );

  if (!transition) {
    console.warn(`[WARN] Transition "${jiraTransitionName}" not found for ${issueKey}`);
    console.warn(
      `[WARN] Available: ${transRes.data.transitions.map((t) => t.name).join(", ")}`
    );
    return;
  }

  await axios.post(
    `${process.env.JIRA_BASE_URL}/rest/api/3/issue/${issueKey}/transitions`,
    { transition: { id: transition.id } },
    { headers: jiraHeaders }
  );

  console.log(`  Transitioned ${issueKey} → "${jiraTransitionName}" (bot: ${botStatusName})`);
}

async function addCommentWithScreenshot(issueKey, status, screenshotPath) {
  // 1. Upload screenshot
  const form = new FormData();
  form.append("file", fs.createReadStream(screenshotPath), {
    filename: path.basename(screenshotPath),
    contentType: "image/png",
  });

  const attachRes = await axios.post(
    `${process.env.JIRA_BASE_URL}/rest/api/3/issue/${issueKey}/attachments`,
    form,
    {
      headers: {
        ...form.getHeaders(),
        Authorization: jiraHeaders.Authorization,
        "X-Atlassian-Token": "no-check",
      },
    }
  );

  const filename = attachRes.data[0].filename;
  console.log(`  Attached screenshot: ${filename}`);

  // 2. Add comment
  const emoji = status === "AI Verified-Pass" ? "✅" : "❌";
  await axios.post(
    `${process.env.JIRA_BASE_URL}/rest/api/3/issue/${issueKey}/comment`,
    {
      body: {
        type: "doc",
        version: 1,
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: `${emoji} AI Test Result: ` },
              { type: "text", text: status, marks: [{ type: "strong" }] },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: `Screenshot: ${filename}`,
                marks: [{ type: "em" }],
              },
            ],
          },
        ],
      },
    },
    { headers: jiraHeaders }
  );

  console.log(`  Comment added to ${issueKey}`);
}

module.exports = { getQAReadyIssues, transitionIssue, addCommentWithScreenshot };