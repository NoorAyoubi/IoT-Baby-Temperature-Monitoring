const { setGlobalOptions } = require("firebase-functions");
const functions = require("firebase-functions");
const { logger } = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();

setGlobalOptions({ maxInstances: 10 });

// دالة HTTP لتقديم صفحة HTML
exports.app = functions.https.onRequest((req, res) => {
  res.sendFile("index.html", { root: "." });
});

// دالة مراقبة درجة الحرارة وإرسال الإيميلات
exports.monitorTemperature = functions.database
  .ref("/sensors/temperature")
  .onWrite(async (change, context) => {
    const temp = change.after.val();

    if (temp === null) return null;

    // التحقق من وجود مكتبة nodemailer
    try {
      const nodemailer = require("nodemailer");

      // تكوين خدمة الإيميل (استخدم متغيرات البيئة في الإنتاج)
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: process.env.EMAIL_USER || "your-email@gmail.com",
          pass: process.env.EMAIL_PASS || "your-password",
        },
      });

      // التحقق من درجة الحرارة
      if (temp > 24 || temp < 20) {
        // إرسال الإيميل
        const mailOptions = {
          from: process.env.EMAIL_USER || "your-email@gmail.com",
          to: "alert@example.com",
          subject: "⚠️ Temperature Alert",
          text: `Temperature is ${temp}°C which is outside safe range (20-24°C)`,
        };

        await transporter.sendMail(mailOptions);

        // تسجيل الإيميل في قاعدة البيانات
        await admin
          .database()
          .ref("email_logs")
          .push({
            temp: temp,
            status: temp > 24 ? "too_high" : "too_low",
            sentAt: admin.database.ServerValue.TIMESTAMP,
          });

        logger.info(`Email alert sent for temperature: ${temp}`);
      }
    } catch (error) {
      logger.error("Failed to send email:", error);
    }
  });
