import "dotenv/config";
import {
  createJob,
  markJobFailed,
  handleRetry,
  getNextJob
} from "./jobRepository";
import { db } from "../db";

describe("Job Repository", () => {

  test("should create a new job with PENDING status", async () => {
    const job = await createJob("TEST", { message: "hello" });

    expect(job).toBeDefined();
    expect(job.type).toBe("TEST");
    expect(job.status).toBe("PENDING");
    expect(job.attempts).toBe(0);
  });

  test("should retry a failed job if attempts < maxRetries", async () => {
    const job = await createJob("TEST_RETRY", { message: "retry" }, 2);

    await markJobFailed(job.id, "error");
    await handleRetry(job.id);

    const result = await db.query(
      "SELECT status, attempts FROM jobs WHERE id = $1",
      [job.id]
    );

    expect(result.rows[0].status).toBe("PENDING");
  });

  test("should mark job as DEAD if maxRetries exceeded", async () => {
    const job = await createJob("TEST_DEAD", { message: "dead" }, 1);

    await markJobFailed(job.id, "error");
    await handleRetry(job.id);

    const result = await db.query(
      "SELECT status FROM jobs WHERE id = $1",
      [job.id]
    );

    expect(result.rows[0].status).toBe("DEAD");
  });
  test("only one worker should pick the same job", async () => {
  // Clean up previous jobs
  await db.query("DELETE FROM job_attempts");
  await db.query("DELETE FROM jobs");

  const job = await createJob("CONCURRENCY_TEST", { x: 1 });

  const workerA = "worker-A";
  const workerB = "worker-B";

  const [jobA, jobB] = await Promise.all([
    getNextJob(workerA),
    getNextJob(workerB)
  ]);

  const pickedJobs = [jobA, jobB].filter(Boolean);

  expect(pickedJobs.length).toBe(1);
});

});

afterAll(async () => {
  await db.end();
});