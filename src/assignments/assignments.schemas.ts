import { z } from "zod";

// multipart FormData has no representation for null. `""` is the
// sentinel for "class-wide". preprocess converts it before the
// nullable schema runs; omitting the field leaves undefined =
// "unchanged" for PATCH, "class-wide" for POST (controller default).
const batchIdField = z.preprocess(
  (v) => (v === "" || v === "none" ? null : v),
  z.string().nullable().optional(),
);

export const createAssignmentSchema = z.strictObject({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().optional(),
  classId: z.string().min(1, "Class is required"),
  batchId: batchIdField,
  subjectId: z.string().min(1, "Subject is required"),
  dueDate: z.coerce.date(),
});

export const updateAssignmentSchema = z.strictObject({
  title: z.string().trim().min(1, "Title is required").optional(),
  description: z.string().trim().optional(),
  classId: z.string().min(1).optional(),
  batchId: batchIdField,
  subjectId: z.string().min(1).optional(),
  dueDate: z.coerce.date().optional(),
});

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;
