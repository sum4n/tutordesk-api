import type { Assignment } from "../generated/prisma/client.js";
import { resolveFileUrl } from "./storage.js";

export interface SerializedAssignment {
  id: string;
  title: string;
  description: string | null;
  pdfUrl: string | null;
  dueDate: string;
  classId: string;
  batchId: string | null;
  subjectId: string;
  createdAt: string;
  updatedAt: string;
}

// Mirrors serializeSubmission: resolveFileUrl passes full URLs through
// untouched (legacy rows) and turns Cloudinary public_ids into URLs.
export function serializeAssignment(a: Assignment): SerializedAssignment {
  return {
    id: a.id,
    title: a.title,
    description: a.description,
    pdfUrl: resolveFileUrl(a.pdfUrl),
    dueDate: a.dueDate.toISOString(),
    classId: a.classId,
    batchId: a.batchId,
    subjectId: a.subjectId,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
}
