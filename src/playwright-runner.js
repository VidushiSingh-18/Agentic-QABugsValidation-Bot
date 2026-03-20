const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

async function runTestCase(testCase, issueKey) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const screenshotDir = path.join(__dirname, "screenshots");
  if (!fs.existsSync(screenshotDir)) fs.mkdirSync(screenshotDir);

  const screenshotPath = path.join(
    screenshotDir,
    `${issueKey}_${testCase.testCaseId}_${Date.now()}.png`
  );

  let passed = true;
  let errorMessage = "";

  try {
    for (const action of testCase.playwrightActions) {
      switch (action.action) {
        case "navigate":
          await page.goto(action.value, { waitUntil: "networkidle" });
          break;
        case "fill":
          await page.fill(action.selector, action.value);
          break;
        case "click":
          await page.click(action.selector);
          break;
        case "check":
          await page.check(action.selector);
          break;
        case "select":
          await page.selectOption(action.selector, action.value);
          break;
        case "waitForSelector":
          await page.waitForSelector(action.selector, { timeout: 8000 });
          break;
        case "screenshot":
          // inline screenshot during test
          break;
      }
    }
    // Verify expected result is present on page
    const pageContent = await page.content();
    if (
      testCase.expectedResult &&
      !pageContent.toLowerCase().includes(
        testCase.expectedResult.toLowerCase().split(" ")[0]
      )
    ) {
      passed = false;
      errorMessage = `Expected result not found: ${testCase.expectedResult}`;
    }
  } catch (err) {
    passed = false;
    errorMessage = err.message;
    console.error(`Test failed for ${testCase.testCaseId}: ${err.message}`);
  }

  // Always take final screenshot
  await page.screenshot({ path: screenshotPath, fullPage: true });
  await browser.close();

  return {
    passed,
    screenshotPath,
    errorMessage,
    status: passed ? "AI Verified-Pass" : "AI Verified-Fail",
  };
}

module.exports = { runTestCase };