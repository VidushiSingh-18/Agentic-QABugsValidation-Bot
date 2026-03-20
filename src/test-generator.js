const OpenAI = require("openai");
const path = require("path");
require("dotenv").config({ 
  path: path.join(__dirname, "../.env"),
  override: true
});

async function generateTestCases(issue) {
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  const summary = issue.fields.summary;
  const description =
    issue.fields.description?.content
      ?.map((c) => c.content?.map((t) => t.text).join(""))
      .join("\n") || "No description provided";

  const prompt = `
You are a QA engineer. Given the Jira issue below, generate structured manual test cases 
that can be executed on ${process.env.TARGET_URL}.

Issue Summary: ${summary}
Description: ${description}

Target site selectors:
  - Username input: #username
  - Password input: #password
  - Sign In button: #signInBtn
  - Error message: .alert-danger

Return a JSON array of test cases. Each item must have:
- "testCaseId": string (e.g. TC-001)
- "title": string
- "steps": array of strings  
- "expectedResult": string
- "playwrightActions": array of { "action": string, "selector": string, "value": string }
  where action is one of: navigate | fill | click | waitForSelector | screenshot

Return ONLY valid JSON array. No markdown, no code fences, no preamble.
`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.3,
    max_tokens: 1500,
  });

  const raw = response.choices[0].message.content.trim();
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  return JSON.parse(cleaned);
}

module.exports = { generateTestCases };