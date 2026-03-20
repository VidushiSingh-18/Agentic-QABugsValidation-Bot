const cron = require("node-cron");
const { runQABot } = require("./index");

// Every day at 9:00 AM
cron.schedule("0 9 * * *", () => {
  console.log("⏰ Scheduled QA Bot triggered");
  runQABot();
});

console.log("Scheduler running. QA Bot will fire daily at 9:00 AM.");