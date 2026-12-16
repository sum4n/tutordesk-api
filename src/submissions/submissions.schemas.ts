import { z } from "zod";

// strictObject: no studentPdfUrl, no status, no grade, no gradedAt.
// The file arrives via multer on req.file.
export const createSubmissionSchema = z.strictObject({
  assignmentId: z.string().min(1, "Assignment is required"),
});

// Discriminated union on status. teacherPdfUrl removed from the graded
// branch — it arrives as a file. A teacher may grade without uploading
// a corrected PDF; the file is optional.
export const updateSubmissionSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("graded"),
    grade: z.string().trim().min(1, "Grade is required"),
    feedback: z.string().trim().nullable().optional(),
  }),
  z.strictObject({
    status: z.literal("returned"),
    feedback: z.string().trim().nullable().optional(),
  }),
]);

export type CreateSubmissionInput = z.infer<typeof createSubmissionSchema>;
export type UpdateSubmissionInput = z.infer<typeof updateSubmissionSchema>;
