const fs = require("fs");
const path = require("path");

const logDir = path.join(__dirname, "../logs");
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir);

function log(message, level = "info") {
  const timestamp = new Date().toISOString();
  const line = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  console.log(line);
  fs.appendFileSync(path.join(logDir, "rsprac-bot.log"), line + "\n");
}

module.exports = { log };