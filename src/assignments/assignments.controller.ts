import type { RequestHandler } from "express";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../errors/AppError.js";
import { uploadPdf } from "../lib/storage.js";
import { serializeAssignment } from "../lib/assignments.js";
import type {
  CreateAssignmentInput,
  UpdateAssignmentInput,
} from "./assignments.schemas.js";

export const listAssignments: RequestHandler = async (req, res) => {
  if (!req.user) throw new AppError("Unauthorized", 401);

  if (req.user.role === "TEACHER") {
    const assignments = await prisma.assignment.findMany({
      orderBy: { dueDate: "asc" },
    });
    res.status(200).json(assignments.map(serializeAssignment));
    return;
  }

  const student = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { classId: true, batchId: true },
  });

  if (!student?.classId) {
    res.status(200).json([]);
    return;
  }

  const assignments = await prisma.assignment.findMany({
    where: {
      classId: student.classId,
      OR: [{ batchId: null }, { batchId: student.batchId ?? "___no-match___" }],
    },
    orderBy: { dueDate: "asc" },
  });

  res.status(200).json(assignments.map(serializeAssignment));
};

export const createAssignment: RequestHandler = async (req, res) => {
  const { title, description, classId, batchId, subjectId, dueDate } =
    req.body as CreateAssignmentInput;

  if (!req.file) {
    throw new AppError("A PDF file is required", 400);
  }

  const parentClass = await prisma.class.findUnique({ where: { id: classId } });
  if (!parentClass) throw new AppError("Class not found", 404);

  const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!subject) throw new AppError("Subject not found", 404);

  if (batchId !== null && batchId !== undefined) {
    const batch = await prisma.batch.findUnique({ where: { id: batchId } });
    if (!batch) throw new AppError("Batch not found", 404);
    if (batch.classId !== classId) {
      throw new AppError("Batch does not belong to the given class", 400);
    }
  }

  const uploaded = await uploadPdf(req.file.buffer, "tutordesk/assignments");

  const created = await prisma.assignment.create({
    data: {
      title,
      description: description ?? null,
      pdfUrl: uploaded.publicId,
      classId,
      batchId: batchId ?? null,
      subjectId,
      dueDate,
    },
  });

  res.status(201).json(serializeAssignment(created));
};

export const updateAssignment: RequestHandler<{ id: string }> = async (
  req,
  res,
) => {
  const { id } = req.params;
  const { title, description, classId, batchId, subjectId, dueDate } =
    req.body as UpdateAssignmentInput;

  const existing = await prisma.assignment.findUnique({ where: { id } });
  if (!existing) throw new AppError("Assignment not found", 404);

  const effectiveClassId = classId ?? existing.classId;
  const effectiveBatchId = batchId !== undefined ? batchId : existing.batchId;

  if (effectiveBatchId !== null) {
    const batch = await prisma.batch.findUnique({
      where: { id: effectiveBatchId },
    });
    if (!batch) throw new AppError("Batch not found", 404);
    if (batch.classId !== effectiveClassId) {
      throw new AppError("Batch does not belong to the class", 400);
    }
  }

  if (classId !== undefined) {
    const newClass = await prisma.class.findUnique({ where: { id: classId } });
    if (!newClass) throw new AppError("Class not found", 404);
  }

  if (subjectId !== undefined) {
    const newSubject = await prisma.subject.findUnique({
      where: { id: subjectId },
    });
    if (!newSubject) throw new AppError("Subject not found", 404);
  }

  // Optional replacement PDF. undefined = leave existing untouched.
  let pdfUrl: string | undefined;
  if (req.file) {
    const uploaded = await uploadPdf(req.file.buffer, "tutordesk/assignments");
    pdfUrl = uploaded.publicId;
  }

  const updated = await prisma.assignment.update({
    where: { id },
    data: {
      title,
      description,
      pdfUrl,
      classId,
      batchId,
      subjectId,
      dueDate,
    },
  });

  res.status(200).json(serializeAssignment(updated));
};

export const deleteAssignment: RequestHandler<{ id: string }> = async (
  req,
  res,
) => {
  const { id } = req.params;

  const existing = await prisma.assignment.findUnique({ where: { id } });
  if (!existing) throw new AppError("Assignment not found", 404);

  await prisma.assignment.delete({ where: { id } });

  res.status(204).end();
};
