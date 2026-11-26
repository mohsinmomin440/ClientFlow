import { processScheduledReminders } from "../src/server/jobs/reminder-processor";

async function main() {
  console.log("[ClientFlow Reminders] Processing due follow-ups and task deadlines...");
  const summary = await processScheduledReminders();
  console.log("[ClientFlow Reminders] Done:", JSON.stringify(summary, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error("[ClientFlow Reminders] Error:", err);
  process.exit(1);
});
