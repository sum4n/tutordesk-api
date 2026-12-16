import "dotenv/config";
import { v2 as cloudinary } from "cloudinary";

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

if (!cloudName || !apiKey || !apiSecret) {
  throw new Error("Cloudinary credentials are not set");
}

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
});

export const PDF_MIME = "application/pdf";
export const PDF_MAX_BYTES = 10 * 1024 * 1024;

export interface UploadedPdf {
  // public_id, stored in the DB. Provider-agnostic on purpose —
  // see resolveFileUrl.
  publicId: string;
}

export async function uploadPdf(
  buffer: Buffer,
  folder: string,
): Promise<UploadedPdf> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "raw",
        format: "pdf",
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error("Cloudinary upload returned no result"));
          return;
        }
        resolve({ publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
}

export async function deletePdf(publicId: string): Promise<void> {
  await cloudinary.uploader.destroy(publicId, { resource_type: "raw" });
}

// Accepts either a stored public_id or an already-resolved URL.
//
// Legacy rows from the json-server era hold full URLs (Drive links the
// tutor pasted). New rows hold public_ids. Both must render. The regex
// is the discriminator: anything starting with http:// or https:// is
// returned untouched; anything else is treated as a public_id.
export function resolveFileUrl(value: string | null): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return cloudinary.url(value, { resource_type: "raw", secure: true });
}
