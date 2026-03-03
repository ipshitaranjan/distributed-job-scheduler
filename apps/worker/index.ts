import "dotenv/config";
import { handleRetry } from "../../packages/queue/jobRepository";

import {
  getNextJob,
  markJobCompleted,
  markJobFailed,
} from "../../packages/queue/jobRepository";
import { randomUUID } from "crypto";

const WORKER_ID = randomUUID();

async function executeJob(job: any) {
  console.log(`[Worker ${WORKER_ID}] Executing job ${job.id}`);

  // Simulate work
  await new Promise((res) => setTimeout(res, 2000));

  // Random failure (30%)
  if (Math.random() < 0.3) {
    throw new Error("Simulated job failure");
  }
}

async function run() {
  while (true) {
    try {
      const job = await getNextJob(WORKER_ID);

      if (!job) {
        console.log(`[Worker ${WORKER_ID}] No job found`);
        await new Promise((res) => setTimeout(res, 3000));
        continue;
      }

      try {
        await executeJob(job);
        await markJobCompleted(job.id);
        console.log(`[Worker ${WORKER_ID}] Job completed ${job.id}`);
      } catch (err: any) {
        await markJobFailed(job.id, err.message);
        await handleRetry(job.id);
        console.log(
          `[Worker ${WORKER_ID}] Job failed ${job.id}: ${err.message}`
        );
      }

    } catch (err) {
      console.log(`[Worker ${WORKER_ID}] DB not ready. Retrying in 3s...`);
      await new Promise((res) => setTimeout(res, 3000));
    }
  }
}

run().catch(console.error);
