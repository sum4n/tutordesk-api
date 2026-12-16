import type { RequestHandler } from "express";
import multer from "multer";
import { PDF_MIME, PDF_MAX_BYTES } from "../lib/storage.js";
import { AppError } from "../errors/AppError.js";

// Memory storage, not disk. Render's filesystem is ephemeral — a
// file written to disk is gone on the next deploy, and the DB row
// that points at it becomes a broken link nobody notices for a week.
// The buffer goes straight to Cloudinary.
const multerSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: PDF_MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== PDF_MIME) {
      cb(new AppError("Only PDF files are accepted", 400));
      return;
    }
    cb(null, true);
  },
}).single("file");

// Wraps multer so its own MulterError (size limit, unexpected field)
// becomes an AppError instead of falling through to the 500 branch.
// fileFilter errors are passed as-is and already are AppErrors.
export const uploadPdfFile: RequestHandler = (req, res, next) => {
  multerSingle(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        next(new AppError("PDF must be 10 MB or smaller", 400));
        return;
      }
      next(new AppError(`Upload error: ${err.message}`, 400));
      return;
    }
    next(err);
  });
};
