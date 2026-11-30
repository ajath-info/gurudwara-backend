import fileUpload from "express-fileupload";

// Parses multipart/form-data requests (text fields -> req.body, files -> req.files).
// JSON / urlencoded requests pass through untouched (handled by body-parser).
const fileUploadParser = fileUpload({
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  abortOnLimit: true,
  responseOnLimit: JSON.stringify({
    error: true,
    code: 413,
    status: 0,
    message: "File size exceeds 10MB limit",
    payload: {},
  }),
});

export const multerMiddleware = (req, res, next) => {
  if (req.files !== undefined) return next(); // already parsed
  return fileUploadParser(req, res, next);
};
