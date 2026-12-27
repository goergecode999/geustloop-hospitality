import { Queue, Worker, Job } from "bullmq";
import IORedis from "ioredis";

export const WORKFLOW_QUEUE_NAME = "guestloop-workflows";

export interface WorkflowJobPayload {
  executionId: string;
  organizationId: string;
  workflowId: string;
  guestId?: string | null;
  bookingId?: string | null;
}

let redisConnection: IORedis | null = null;
let workflowQueue: Queue<WorkflowJobPayload> | null = null;

export function isRedisQueueEnabled(): boolean {
  return (
    process.env.USE_REDIS_QUEUE === "true" &&
    Boolean(process.env.REDIS_URL && process.env.REDIS_URL.trim().length > 0)
  );
}

export function getRedisConnection(): IORedis | null {
  if (!isRedisQueueEnabled()) return null;
  if (!redisConnection) {
    redisConnection = new IORedis(process.env.REDIS_URL!, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
    });
    redisConnection.on("error", (err) => {
      console.warn("[Queue] Redis connection warning:", err.message);
    });
  }
  return redisConnection;
}

export function getWorkflowQueue(): Queue<WorkflowJobPayload> | null {
  if (!isRedisQueueEnabled()) return null;
  if (!workflowQueue) {
    const conn = getRedisConnection();
    if (!conn) return null;
    workflowQueue = new Queue<WorkflowJobPayload>(WORKFLOW_QUEUE_NAME, {
      connection: conn,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 500,
      },
    });
  }
  return workflowQueue;
}

export async function enqueueWorkflowJob(
  payload: WorkflowJobPayload,
  delayMs = 0
): Promise<{ mode: "BULLMQ_REDIS" | "POSTGRES_FALLBACK"; jobId: string }> {
  const queue = getWorkflowQueue();
  if (queue) {
    try {
      const job = await queue.add("execute-workflow", payload, {
        delay: Math.max(0, delayMs),
        jobId: `wf-${payload.executionId}`,
      });
      return { mode: "BULLMQ_REDIS", jobId: String(job.id) };
    } catch (err) {
      console.warn(
        "[Queue] BullMQ enqueue failed, falling back to PostgreSQL scheduler:",
        err instanceof Error ? err.message : err
      );
    }
  }
  return { mode: "POSTGRES_FALLBACK", jobId: payload.executionId };
}

export function startBullMQWorker(
  processor: (payload: WorkflowJobPayload) => Promise<void>
): Worker<WorkflowJobPayload> | null {
  const conn = getRedisConnection();
  if (!conn) return null;

  const worker = new Worker<WorkflowJobPayload>(
    WORKFLOW_QUEUE_NAME,
    async (job: Job<WorkflowJobPayload>) => {
      await processor(job.data);
    },
    { connection: conn, concurrency: 5 }
  );

  worker.on("completed", (job) => {
    console.log(`[BullMQ Worker] Completed job ${job.id}`);
  });
  worker.on("failed", (job, err) => {
    console.error(`[BullMQ Worker] Failed job ${job?.id}:`, err.message);
  });

  return worker;
}
