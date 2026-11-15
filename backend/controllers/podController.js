
const pool = require("../config/db");
const fs = require("fs/promises");
const path = require("path");

const UPLOAD_DIR = path.join(
  __dirname,
  "..",
  "uploads",
  "pods"
);

const SELECT_PODS = `
  SELECT
    p.id,
    p.booking_id AS "bookingId",
    b.awb,
    p.receiver_name AS "receiverName",
    p.delivered_at AS "deliveredAt",
    p.remarks,
    p.file_name AS "fileName",
    p.file_type AS "fileType",
    p.file_size AS "fileSize",
    p.created_at AS "createdAt"
  FROM pods p
  JOIN bookings b ON b.id = p.booking_id
`;

function getStoredPath(name) {
  return path.join(UPLOAD_DIR, path.basename(name));
}

async function removeUploadedFile(file) {
  if (!file) return;
  await fs.unlink(file.path).catch(() => {});
}

exports.getPODs = async (req, res) => {
  try {
    const result = await pool.query(
      `${SELECT_PODS}
       ORDER BY p.created_at DESC, p.id DESC`
    );

    return res.json({
      success: true,
      pods: result.rows
    });
  } catch (error) {
    console.error("GET PODS ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load POD records"
    });
  }
};

exports.uploadPOD = async (req, res) => {
  try {
    const {
      bookingId,
      receiverName,
      deliveredAt,
      remarks
    } = req.body;

    const bookingIdValue = String(bookingId || "").trim();
    const receiver = String(receiverName || "").trim();
    const date = new Date(deliveredAt);

    if (
      !/^\d+$/.test(bookingIdValue) ||
      !receiver ||
      receiver.length > 150 ||
      !deliveredAt ||
      Number.isNaN(date.getTime()) ||
      date.getTime() > Date.now() + 60000 ||
      typeof remarks !== "undefined" &&
        (typeof remarks !== "string" || remarks.length > 5000) ||
      !req.file
    ) {
      await removeUploadedFile(req.file);

      return res.status(400).json({
        success: false,
        message: "Enter valid delivery details and a POD file"
      });
    }

    const booking = await pool.query(
      "SELECT id, status FROM bookings WHERE id = $1",
      [bookingIdValue]
    );

    if (!booking.rows.length) {
      await removeUploadedFile(req.file);

      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    if (booking.rows[0].status !== "Delivered") {
      await removeUploadedFile(req.file);

      return res.status(400).json({
        success: false,
        message: "Mark booking as Delivered before uploading POD"
      });
    }

    const result = await pool.query(
      `INSERT INTO pods
        (
          booking_id,
          receiver_name,
          delivered_at,
          remarks,
          file_name,
          stored_name,
          file_type,
          file_size
        )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id`,
      [
        bookingIdValue,
        receiver,
        date.toISOString(),
        String(remarks || "").trim(),
        req.file.originalname,
        req.file.filename,
        req.file.mimetype,
        req.file.size
      ]
    );

    const saved = await pool.query(
      `${SELECT_PODS}
       WHERE p.id = $1`,
      [result.rows[0].id]
    );

    return res.status(201).json({
      success: true,
      message: "POD uploaded successfully",
      pod: saved.rows[0]
    });
  } catch (error) {
    await removeUploadedFile(req.file);
    console.error("UPLOAD POD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to upload POD"
    });
  }
};

exports.getPODFile = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT stored_name, file_name, file_type
       FROM pods
       WHERE id = $1`,
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "POD not found"
      });
    }

    const pod = result.rows[0];
    const filePath = getStoredPath(pod.stored_name);

    await fs.access(filePath);

    const safeName = pod.file_name
      .replace(/[\r\n"\\]/g, "_")
      .slice(0, 255);

    const download = req.query.download === "1";

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");

    if (download) {
      return res.download(filePath, safeName);
    }

    res.setHeader("Content-Type", pod.file_type);
    res.setHeader(
      "Content-Disposition",
      "inline"
    );

    return res.sendFile(filePath);
  } catch (error) {
    console.error("POD FILE ERROR:", error);

    if (res.headersSent) return;

    return res.status(404).json({
      success: false,
      message: "POD file not available"
    });
  }
};

exports.deletePOD = async (req, res) => {
  try {
    const result = await pool.query(
      `DELETE FROM pods
       WHERE id = $1
       RETURNING stored_name`,
      [req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "POD not found"
      });
    }

    await fs.unlink(
      getStoredPath(result.rows[0].stored_name)
    ).catch((error) => {
      if (error.code !== "ENOENT") {
        console.error("POD FILE CLEANUP ERROR:", error);
      }
    });

    return res.json({
      success: true,
      message: "POD deleted successfully"
    });
  } catch (error) {
    console.error("DELETE POD ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete POD"
    });
  }
};
