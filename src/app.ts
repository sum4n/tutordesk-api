import express from "express";
import cors from "cors";
import helmet from "helmet";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./auth/auth.routes.js";
import { classRouter } from "./classes/classes.routes.js";
import { batchRouter } from "./batches/batches.routes.js";
import { userRouter } from "./users/users.routes.js";
import { assignmentRouter } from "./assignments/assignments.routes.js";
import { subjectRouter } from "./subjects/subjects.routes.js";
import { submissionRouter } from "./submissions/submissions.routes.js";

export const app = express();
// Render, Netlify, and any reverse proxy forward the real client IP
// in X-Forwarded-For. Without this, req.ip is the proxy's internal
// address — every user shares one bucket, and five wrong passwords
// anywhere lock out the entire system. 1 = trust one hop.
app.set("trust proxy", 1);

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Health check route
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/auth", authRouter);

app.use("/classes", classRouter);
app.use("/batches", batchRouter);

app.use("/users", userRouter);
app.use("/assignments", assignmentRouter);
app.use("/subjects", subjectRouter);
app.use("/submissions", submissionRouter);

app.use(errorHandler);
