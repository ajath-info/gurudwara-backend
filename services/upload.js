import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// All uploads are stored in <project>/public/uploads/<folder>/ and served
// statically by express (and nginx) at /uploads/<folder>/<file>
export const PUBLIC_DIR = path.join(__dirname, "..", "public");
export const UPLOAD_ROOT = path.join(PUBLIC_DIR, "uploads");
export const UPLOAD_URL_PREFIX = "/uploads/";

const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".gif", ".webp"];

const MIME_TO_EXT = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

const sanitizeFolder = (folder = "misc") =>
  String(folder).replace(/[^a-zA-Z0-9_-]/g, "") || "misc";

/**
 * Save a single image file (from express-fileupload) to public/uploads/<folder>
 * @param {Object} file - express-fileupload file object
 * @param {String} folder - sub folder e.g. 'gurudwaras', 'rewards', 'avatars', 'profiles'
 * @returns {Promise<String>} - relative public URL e.g. /uploads/gurudwaras/abc.jpg
 */
export const uploadImage = async (file, folder = "misc") => {
  try {
    const safeFolder = sanitizeFolder(folder);
    let ext = path.extname(file.name || "").toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) {
      ext = MIME_TO_EXT[file.mimetype] || "";
    }
    if (!ALLOWED_EXT.includes(ext)) {
      throw new Error("Only image files (jpeg, jpg, png, gif, webp) are allowed");
    }

    const dir = path.join(UPLOAD_ROOT, safeFolder);
    await fs.mkdir(dir, { recursive: true });

    const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    const dest = path.join(dir, fileName);

    if (typeof file.mv === "function") {
      await file.mv(dest);
    } else if (file.data) {
      await fs.writeFile(dest, file.data);
    } else {
      throw new Error("Invalid file object");
    }

    return `${UPLOAD_URL_PREFIX}${safeFolder}/${fileName}`;
  } catch (error) {
    console.error("Image upload error:", error);
    throw new Error(`Failed to upload image: ${error.message}`);
  }
};

/**
 * Save multiple images
 * @returns {Promise<Array<String>>}
 */
export const uploadMultipleImages = async (files, folder = "misc") => {
  const list = Array.isArray(files) ? files : [files];
  return Promise.all(list.map((f) => uploadImage(f, folder)));
};

/**
 * Convert a stored image URL (absolute or relative) to an absolute file path
 * inside public/uploads. Returns null if the URL is not a local upload.
 */
const urlToLocalPath = (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== "string") return null;
  let pathname = imageUrl;
  try {
    if (/^https?:\/\//i.test(imageUrl)) pathname = new URL(imageUrl).pathname;
  } catch {
    return null;
  }
  if (!pathname.startsWith(UPLOAD_URL_PREFIX)) return null;
  const filePath = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(pathname)));
  // prevent path traversal outside uploads dir
  if (!filePath.startsWith(UPLOAD_ROOT)) return null;
  return filePath;
};

/**
 * Delete a local uploaded image by its URL. Never throws.
 */
export const deleteImage = async (imageUrl) => {
  const filePath = urlToLocalPath(imageUrl);
  if (!filePath) return { result: "skipped" };
  try {
    await fs.unlink(filePath);
    return { result: "ok" };
  } catch (error) {
    console.warn(`Could not delete file ${filePath}:`, error.message);
    return { result: "error", error };
  }
};

export const deleteMultipleImages = async (imageUrls = []) =>
  Promise.all((imageUrls || []).map((u) => deleteImage(u)));

/**
 * Get the public base URL of the server (used to build absolute image URLs
 * for the mobile app). Uses BASE_URL from env if set, otherwise request host.
 */
export const getBaseUrl = (req) => {
  if (process.env.BASE_URL) return process.env.BASE_URL.replace(/\/+$/, "");
  if (!req) return "";
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  return `${proto}://${req.get("host")}`;
};

/**
 * Convert a relative upload URL (/uploads/...) into an absolute URL.
 * Absolute URLs and data: URIs are returned unchanged.
 */
export const toAbsoluteUrl = (url, req) => {
  if (typeof url !== "string" || !url.startsWith(UPLOAD_URL_PREFIX)) return url;
  return `${getBaseUrl(req)}${url}`;
};

/**
 * If an absolute URL points to this server's /uploads folder, convert it back to
 * the relative path stored in DB. Other URLs are returned unchanged.
 */
export const toRelativeUploadPath = (url, req) => {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return url;
  try {
    const u = new URL(url);
    const base = getBaseUrl(req);
    const sameHost =
      (req && u.host === req.get("host")) ||
      (base && u.host === new URL(base).host);
    if (sameHost && u.pathname.startsWith(UPLOAD_URL_PREFIX)) return u.pathname;
  } catch {
    /* ignore */
  }
  return url;
};
