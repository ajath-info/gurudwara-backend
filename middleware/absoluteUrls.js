import { UPLOAD_URL_PREFIX, getBaseUrl } from "../services/upload.js";

/**
 * Rewrites every locally-stored image path ("/uploads/...") found anywhere in a
 * JSON response into an absolute URL (e.g. http://<host>/uploads/...), so the
 * mobile app can load images served from this server's public/uploads folder.
 */
const absolutize = (value, base) => {
  if (typeof value === "string") {
    if (value.startsWith(UPLOAD_URL_PREFIX)) return base + value;
    // JSON-encoded string containing upload paths (e.g. '["/uploads/a.jpg"]')
    if (value.includes(`"${UPLOAD_URL_PREFIX}`)) {
      return value.split(`"${UPLOAD_URL_PREFIX}`).join(`"${base}${UPLOAD_URL_PREFIX}`);
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((v) => absolutize(v, base));
  if (Object.prototype.toString.call(value) === "[object Object]") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = absolutize(v, base);
    return out;
  }
  return value; // numbers, booleans, null, Date, Buffer...
};

export const absoluteUploadUrls = (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = (body) => originalJson(absolutize(body, getBaseUrl(req)));
  next();
};
