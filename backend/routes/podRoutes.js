
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const {
  getPODs,
  uploadPOD,
  getPODFile,
  deletePOD
} = require("../controllers/podController");

const router = express.Router();

const { requireAdmin: podRequireAdmin } = require("../middleware/adminMiddleware");

router.use(podRequireAdmin);

const uploadDir = path.join(
  __dirname,
  "..",
  "uploads",
  "pods"
);

fs.mkdirSync(uploadDir, { recursive: true });

const allowedTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf"
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const extension = allowedTypes[file.mimetype];

    cb(
      null,
      `${crypto.randomUUID()}${extension || ""}`
    );
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1
  },
  fileFilter: (req, file, cb) => {
    if (!allowedTypes[file.mimetype]) {
      return cb(
        new Error("Only JPG, PNG, WEBP and PDF allowed")
      );
    }

    cb(null, true);
  }
});

router.get("/", getPODs);

router.post(
  "/",
  (req, res, next) => {
    upload.single("file")(req, res, (error) => {
      if (error) {
        return res.status(400).json({
          success: false,
          message:
            error.code === "LIMIT_FILE_SIZE"
              ? "Maximum file size is 5 MB"
              : error.message
        });
      }

      next();
    });
  },
  uploadPOD
);

router.get("/:id/file", getPODFile);
router.delete("/:id", deletePOD);

module.exports = router;
