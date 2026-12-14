const nodemailer = require("nodemailer");
const Notification = require("../models/Notification");

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return transporter;
};

const createNotification = async ({ userId, title, message, type = "system", link = "", email = null }) => {
  if (!userId) return null;

  const notification = await Notification.create({
    userId,
    title,
    message,
    type,
    link,
  });

  if (email) {
    const mailer = getTransporter();
    if (mailer) {
      mailer
        .sendMail({
          from: process.env.EMAIL_FROM || "noreply@internship-monitor.local",
          to: email,
          subject: title,
          text: message,
        })
        .catch((err) => console.error("Email notification error:", err.message));
    }
  }

  return notification;
};

module.exports = { createNotification };
