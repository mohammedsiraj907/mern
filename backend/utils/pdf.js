const PDFDocument = require("pdfkit");
const { v2: cloudinary } = require("cloudinary");

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

const configureCloudinary = () => {
  if (!isCloudinaryConfigured()) return false;
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  return true;
};

const buildCertificatePdfBuffer = ({
  certId,
  verificationCode,
  internName,
  internshipTitle,
  companyName,
  startDate,
  endDate,
  finalScore,
  grade,
  attendancePercent,
  issuedAt,
}) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 50 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Border
    doc.rect(25, 25, doc.page.width - 50, doc.page.height - 50).lineWidth(3).stroke("#1e3a8a");
    doc.rect(35, 35, doc.page.width - 70, doc.page.height - 70).lineWidth(1).stroke("#93c5fd");

    doc.moveDown(1.5);
    doc
      .fontSize(14)
      .fillColor("#475569")
      .text("INTERNSHIP MONITORING & EVALUATION SYSTEM", { align: "center" });

    doc.moveDown(0.8);
    doc
      .fontSize(34)
      .fillColor("#0f172a")
      .text("Certificate of Completion", { align: "center" });

    doc.moveDown(1);
    doc.fontSize(14).fillColor("#334155").text("This is to certify that", { align: "center" });

    doc.moveDown(0.5);
    doc.fontSize(26).fillColor("#1d4ed8").text(internName, { align: "center" });

    doc.moveDown(0.6);
    doc
      .fontSize(14)
      .fillColor("#334155")
      .text(
        `has successfully completed the internship "${internshipTitle}" at ${companyName}`,
        { align: "center" }
      );

    const startStr = new Date(startDate).toISOString().slice(0, 10);
    const endStr = new Date(endDate).toISOString().slice(0, 10);
    doc.moveDown(0.4);
    doc.fontSize(12).fillColor("#475569").text(`Duration: ${startStr} to ${endStr}`, { align: "center" });

    doc.moveDown(1);
    doc
      .fontSize(13)
      .fillColor("#0f172a")
      .text(
        `Final Score: ${finalScore}%   |   Grade: ${grade}   |   Attendance: ${attendancePercent}%`,
        { align: "center" }
      );

    doc.moveDown(2.2);
    doc
      .fontSize(10)
      .fillColor("#64748b")
      .text(
        `Certificate ID: ${certId}   |   Verification Code: ${verificationCode}   |   Issued: ${new Date(
          issuedAt
        )
          .toISOString()
          .slice(0, 10)}`,
        { align: "center" }
      );

    doc.end();
  });

const uploadPdfBufferToCloudinary = async (buffer, publicId) => {
  if (!configureCloudinary()) return "";

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "internship-monitor/certificates",
        public_id: publicId,
        resource_type: "raw",
        format: "pdf",
      },
      (err, result) => {
        if (err) return reject(err);
        return resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
};

module.exports = {
  isCloudinaryConfigured,
  configureCloudinary,
  buildCertificatePdfBuffer,
  uploadPdfBufferToCloudinary,
  cloudinary,
};
