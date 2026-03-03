import "dotenv/config";
import express from "express";
import { createJob } from "../../packages/queue/jobRepository";
import { db } from "../../packages/db";

const app = express();
app.use(express.json());

/**
 * POST /jobs
 * Create a new job
 */
app.post("/jobs", async (req, res) => {
  const { type, payload } = req.body;

  if (!type || !payload) {
    return res.status(400).json({
      error: "type and payload are required",
    });
  }

  try {
    const job = await createJob(type, payload);

    res.status(201).json({
      id: job.id,
      status: job.status,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Failed to create job",
    });
  }
});

/**
 * GET /jobs/:id
 * Get job status
 */
app.get("/jobs/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const result = await db.query(
      `
      SELECT id, status, attempts, max_retries
      FROM jobs
      WHERE id = $1
      `,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Job not found",
      });
    }

    const job = result.rows[0];

    res.json({
      id: job.id,
      status: job.status,
      attempts: job.attempts,
      maxRetries: job.max_retries,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Failed to fetch job",
    });
  }
});


const PORT = 3000;
app.listen(PORT, () => {
  console.log(`[API] Server running on http://localhost:${PORT}`);
});
