export type JobStatus =
  | "PENDING"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "DEAD";

export interface Job {
  id: string;
  type: string;
  payload: any;
  status: JobStatus;
  maxRetries: number;
  attempts: number;
  lockedAt: Date | null;
  lockedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

