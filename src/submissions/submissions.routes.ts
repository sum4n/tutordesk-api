import { Router } from "express";
import { validateBody } from "../middleware/validate.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import {
  createSubmissionSchema,
  updateSubmissionSchema,
} from "./submissions.schemas.js";
import {
  listSubmissions,
  createSubmission,
  updateSubmission,
} from "./submissions.controller.js";
import { uploadPdfFile } from "../middleware/uploadPdf.js";

export const submissionRouter = Router();

// GET is role-branched inside the controller.
submissionRouter.get("/", authenticate, listSubmissions);

// POST is student-only — teachers do not submit work.
// uploadPdfFile BEFORE validateBody: multer populates req.body and
// req.file, and Zod validates what multer produced. Without this
// order, a multipart request reaches validateBody with an empty
// req.body and fails on every required field.
submissionRouter.post(
  "/",
  authenticate,
  requireRole("STUDENT"),
  uploadPdfFile,
  validateBody(createSubmissionSchema),
  createSubmission,
);

// PATCH is teacher-only — students resubmit by POSTing a new row,
// which preserves the returned row in history.
submissionRouter.patch(
  "/:id",
  authenticate,
  requireRole("TEACHER"),
  uploadPdfFile,
  validateBody(updateSubmissionSchema),
  updateSubmission,
);
