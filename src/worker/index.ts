import { prisma } from "../lib/prisma";
import {
  isRedisQueueEnabled,
  startBullMQWorker,
  WorkflowJobPayload,
} from "../lib/queue";
import {
  executeWorkflowRun,
  processDueScheduledExecutions,
} from "../lib/workflows";

async function startWorker() {
  console.log("[GuestLoop Worker] Starting background automation processor...");

  if (isRedisQueueEnabled()) {
    console.log("[GuestLoop Worker] Mode: BullMQ + Redis");
    startBullMQWorker(async (payload: WorkflowJobPayload) => {
      await executeWorkflowRun(payload.executionId);
    });
  } else {
    console.log(
      "[GuestLoop Worker] Mode: PostgreSQL durable queue fallback (Redis/BullMQ disabled)"
    );
  }

  const runTick = async () => {
    try {
      const count = await processDueScheduledExecutions(50);
      if (count > 0) {
        console.log(`[GuestLoop Worker] Processed ${count} due workflow execution(s).`);
      }
    } catch (err) {
      console.error("[GuestLoop Worker] Polling error:", err);
    }
  };

  await runTick();
  const timer = setInterval(() => void runTick(), 30_000);

  const shutdown = async () => {
    clearInterval(timer);
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

startWorker().catch((err) => {
  console.error("[GuestLoop Worker] Fatal error:", err);
  process.exit(1);
});
