import { db } from "../db";
import { randomUUID } from "crypto";
import { Job, JobStatus } from "../types/job";

/**
 * Create a new job
 */
export async function createJob(
  type: string,
  payload: any,
  maxRetries = 3
): Promise<Job> {
  const id = randomUUID();

  const result = await db.query(
    `
    INSERT INTO jobs (
      id,
      type,
      payload,
      status,
      max_retries,
      attempts,
      created_at,
      updated_at
    )
    VALUES ($1, $2, $3, 'PENDING', $4, 0, NOW(), NOW())
    RETURNING *
    `,
    [id, type, payload, maxRetries]
  );

  return mapRowToJob(result.rows[0]);
}

/**
 * Fetch next available job using row locking
 * Prevents multiple workers from picking same job
 */
export async function getNextJob(workerId: string): Promise<Job | null> {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const selectResult = await client.query(
      `
      SELECT *
      FROM jobs
      WHERE status = 'PENDING'
      ORDER BY created_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
      `
    );

    if (selectResult.rows.length === 0) {
      await client.query("COMMIT");
      return null;
    }

    const jobId = selectResult.rows[0].id;

    const updateResult = await client.query(
      `
      UPDATE jobs
      SET status = 'RUNNING',
          locked_by = $1,
          locked_at = NOW(),
          updated_at = NOW()
      WHERE id = $2
      RETURNING *
      `,
      [workerId, jobId]
    );

    await client.query("COMMIT");

    return mapRowToJob(updateResult.rows[0]);

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Mark job as completed
 */
export async function markJobCompleted(jobId: string) {
  await db.query(
    `
    UPDATE jobs
    SET status = 'COMPLETED',
        updated_at = NOW()
    WHERE id = $1
    `,
    [jobId]
  );
}

/**
 * Mark job as failed and increment attempts
 */
export async function markJobFailed(jobId: string, errorMessage: string) {
  // Increment attempts and capture new attempt count
  const updateResult = await db.query(
    `
    UPDATE jobs
    SET status = 'FAILED',
        attempts = attempts + 1,
        updated_at = NOW()
    WHERE id = $1
    RETURNING attempts
    `,
    [jobId]
  );

  const currentAttempt = updateResult.rows[0].attempts;

  // Insert failure record including status
  await db.query(
    `
    INSERT INTO job_attempts (job_id, attempt_number, status, error_message)
    VALUES ($1, $2, 'FAILED', $3)
    `,
    [jobId, currentAttempt, errorMessage]
  );
}

/**
 * Retry logic
 * If attempts < max_retries → PENDING
 * If attempts >= max_retries → DEAD
 */
export async function handleRetry(jobId: string) {
  const result = await db.query(
    `
    SELECT attempts, max_retries
    FROM jobs
    WHERE id = $1
    `,
    [jobId]
  );

  const job = result.rows[0];

  if (!job) {
    throw new Error("Job not found");
  }

  if (job.attempts < job.max_retries) {
    await db.query(
      `
      UPDATE jobs
      SET status = 'PENDING',
          updated_at = NOW()
      WHERE id = $1
      `,
      [jobId]
    );
  } else {
    await db.query(
      `
      UPDATE jobs
      SET status = 'DEAD',
          updated_at = NOW()
      WHERE id = $1
      `,
      [jobId]
    );
  }
}

/**
 * Map DB row → Job type
 */
function mapRowToJob(row: any): Job {
  return {
    id: row.id,
    type: row.type,
    payload: row.payload,
    status: row.status as JobStatus,
    maxRetries: row.max_retries,
    attempts: row.attempts,
    lockedAt: row.locked_at,
    lockedBy: row.locked_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}