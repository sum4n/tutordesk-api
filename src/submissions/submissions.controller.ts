import type { RequestHandler } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../errors/AppError.js";
import { serializeSubmission } from "../lib/submissions.js";
import type {
  CreateSubmissionInput,
  UpdateSubmissionInput,
} from "./submissions.schemas.js";
import { uploadPdf } from "../lib/storage.js";

export const listSubmissions: RequestHandler = async (req, res) => {
  if (!req.user) throw new AppError("Unauthorized", 401);

  if (req.user.role === "TEACHER") {
    const studentIdParam = req.query["studentId"];
    const studentId =
      typeof studentIdParam === "string" ? studentIdParam : undefined;

    const all = await prisma.submission.findMany({
      where: studentId ? { studentId } : undefined,
      orderBy: { submittedAt: "desc" },
    });

    res.status(200).json(all.map(serializeSubmission));
    return;
  }

  // Student: only their own, and only the LATEST per assignment.
  // A RETURNED row followed by a resubmission must not shadow the
  // newer SUBMITTED row — the frontend picks the first match by
  // assignmentId, so "latest" is the only correct answer to send.
  const own = await prisma.submission.findMany({
    where: { studentId: req.user.id },
    orderBy: { submittedAt: "desc" },
  });

  // Map preserves insertion order; we iterate newest-first and keep
  // the first row seen per assignmentId.
  const latestByAssignment = new Map<string, (typeof own)[number]>();
  for (const submission of own) {
    if (!latestByAssignment.has(submission.assignmentId)) {
      latestByAssignment.set(submission.assignmentId, submission);
    }
  }

  res
    .status(200)
    .json(Array.from(latestByAssignment.values()).map(serializeSubmission));
};

export const createSubmission: RequestHandler = async (req, res) => {
  if (!req.user) throw new AppError("Unauthorized", 401);

  const { assignmentId } = req.body as CreateSubmissionInput;

  // File only. Students submit from a phone — they have a PDF, not a
  // hosted URL.
  if (!req.file) {
    throw new AppError("A PDF file is required", 400);
  }

  const student = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { classId: true, batchId: true },
  });
  if (!student?.classId) {
    throw new AppError("You are not enrolled in a class", 403);
  }

  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
  });
  if (!assignment) throw new AppError("Assignment not found", 404);

  if (assignment.classId !== student.classId) {
    throw new AppError("Assignment not available to your class", 403);
  }
  if (assignment.batchId !== null && assignment.batchId !== student.batchId) {
    throw new AppError("Assignment not available to your batch", 403);
  }

  const latest = await prisma.submission.findFirst({
    where: { assignmentId, studentId: req.user.id },
    orderBy: { submittedAt: "desc" },
  });
  if (latest && latest.status !== "RETURNED") {
    throw new AppError("You have already submitted this assignment", 409);
  }

  // Upload before the DB write. A Cloudinary failure leaves no row and
  // the student retries — cleaner than a row pointing at a missing file.
  const uploaded = await uploadPdf(req.file.buffer, "tutordesk/submissions");

  const created = await prisma.submission.create({
    data: {
      assignmentId,
      studentId: req.user.id,
      studentPdfUrl: uploaded.publicId,
      status: "SUBMITTED",
      submittedAt: new Date(),
      grade: null,
      feedback: null,
      teacherPdfUrl: null,
      gradedAt: null,
    },
  });

  res.status(201).json(serializeSubmission(created));
};

export const updateSubmission: RequestHandler<{ id: string }> = async (
  req,
  res,
) => {
  const { id } = req.params;
  const body = req.body as UpdateSubmissionInput;

  const existing = await prisma.submission.findUnique({ where: { id } });
  if (!existing) throw new AppError("Submission not found", 404);

  // RETURNED means "waiting for the student." There is nothing to
  // grade until they resubmit as a new SUBMITTED row.
  if (existing.status === "RETURNED") {
    throw new AppError(
      "Cannot update a returned submission; wait for the student to resubmit",
      409,
    );
  }

  // Discriminated union narrows body on status.
  if (body.status === "graded") {
    // Optional corrected PDF. Undefined = leave existing untouched.
    // A teacher fixing a typo in the grade does not have to re-upload.
    let teacherPdfUrl: string | undefined;
    if (req.file) {
      const uploaded = await uploadPdf(req.file.buffer, "tutordesk/graded");
      teacherPdfUrl = uploaded.publicId;
    }

    const updated = await prisma.submission.update({
      where: { id },
      data: {
        status: "GRADED",
        grade: body.grade,
        feedback: body.feedback ?? null,
        teacherPdfUrl,
        gradedAt: new Date(),
      },
    });
    res.status(200).json(serializeSubmission(updated));
    return;
  }

  // body.status === "returned"
  // A returned submission has no teacher PDF — the teacher is sending
  // it back, not annotating it. Reject a file rather than silently
  // upload and discard.
  if (req.file) {
    throw new AppError("Returned submissions cannot have a PDF", 400);
  }

  const updated = await prisma.submission.update({
    where: { id },
    data: {
      status: "RETURNED",
      feedback: body.feedback ?? null,
      grade: null,
      teacherPdfUrl: null,
      gradedAt: null,
    },
  });
  res.status(200).json(serializeSubmission(updated));
};
