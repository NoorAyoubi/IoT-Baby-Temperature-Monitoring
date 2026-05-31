// =============================================
// functions/index.js
// Firebase Cloud Function to monitor temperature
// and send email alerts when in danger zone
// =============================================

const functions = require("firebase-functions");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");

// Initialize Firebase Admin
admin.initializeApp();

// =============================================
// 📧 STEP 1: CONFIGURE YOUR EMAIL SETTINGS
// =============================================
// OPTION A: Using Brevo (Recommended - Free: 300 emails/day)
// Sign up at: https://www.brevo.com
// =============================================
const transporter = nodemailer.createTransport({
  host: "smtp-relay.brevo.com", // Brevo SMTP server
  port: 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: "YOUR_BREVO_EMAIL@example.com", // Replace with your Brevo login email
    pass: "YOUR_BREVO_SMTP_KEY", // Replace with your Brevo SMTP key
  },
});

// OPTION B: Using Gmail (Alternative - May have limits)
// const transporter = nodemailer.createTransport({
//     host: 'smtp.gmail.com',
//     port: 465,
//     secure: true,
//     auth: {
//         user: 'your.email@gmail.com',  // Replace with your Gmail
//         pass: 'YOUR_APP_PASSWORD'       // Use App Password, not regular password
//     }
// });

// =============================================
// 👥 STEP 2: SET RECIPIENT EMAIL ADDRESSES
// =============================================
// Add all email addresses that should receive alerts
// =============================================
const ALERT_EMAILS = [
  "parent1@gmail.com", // 👈 Father's email
  "parent2@gmail.com", // 👈 Mother's email
  "your.email@gmail.com", // 👈 Your email
];

// =============================================
// 🎯 MAIN FUNCTION: Check temperature and send alerts
// This function runs automatically whenever
// temperature changes in the database
// =============================================
exports.checkTemperatureAlert = functions.database
  .ref("/sensors/temperature") // Must match your database path
  .onWrite(async (change, context) => {
    const newTemp = change.after.val(); // New temperature value
    const oldTemp = change.before.val(); // Previous temperature value
    const now = Date.now();

    // Validate temperature data
    if (newTemp === null || newTemp === undefined || isNaN(newTemp)) {
      console.log("❌ Invalid or missing temperature data");
      return null;
    }

    console.log(`🌡️ Temperature changed: ${oldTemp || "N/A"} → ${newTemp}°C`);

    // 🔴 Check if temperature is in danger zone
    // Danger if: HOT (>24°C) or COLD (<20°C)
    const isDanger = newTemp > 24 || newTemp < 20;

    if (isDanger) {
      console.log("⚠️ DANGER ZONE detected! Sending email alerts...");

      // Prepare email content
      const statusText = newTemp > 24 ? "🔥 TOO HOT" : "❄️ TOO COLD";
      const statusColor = newTemp > 24 ? "#e74c3c" : "#3498db";

      const mailOptions = {
        from: "\"🏠 Room Monitor\" <alerts@yourmonitor.com>", // Sender name and email
        to: ALERT_EMAILS.join(", "), // Send to all recipients at once
        subject: `🚨 TEMPERATURE ALERT: ${newTemp}°C - ${statusText}`,
        html: `
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <style>
                            body { font-family: Arial, sans-serif; }
                            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                            .header { background-color: ${statusColor}; color: white; padding: 20px; text-align: center; border-radius: 10px; }
                            .content { padding: 20px; background: #f9f9f9; border-radius: 10px; margin-top: 20px; }
                            .temp { font-size: 48px; font-weight: bold; text-align: center; margin: 20px 0; }
                            .button { background: #3498db; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; display: inline-block; }
                            .footer { margin-top: 20px; text-align: center; color: #7f8c8d; font-size: 12px; }
                        </style>
                    </head>
                    <body>
                        <div class="container">
                            <div class="header">
                                <h1>⚠️ Temperature Alert!</h1>
                            </div>
                            <div class="content">
                                <h2 style="text-align: center; color: ${statusColor};">${statusText}</h2>
                                <div class="temp">${newTemp}°C</div>
                                
                                <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                                    <tr>
                                        <td style="padding: 10px; border: 1px solid #ddd;"><strong>Current Temperature:</strong></td>
                                        <td style="padding: 10px; border: 1px solid #ddd;">${newTemp}°C</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 10px; border: 1px solid #ddd;"><strong>Previous Temperature:</strong></td>
                                        <td style="padding: 10px; border: 1px solid #ddd;">${oldTemp || "N/A"}°C</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 10px; border: 1px solid #ddd;"><strong>Time:</strong></td>
                                        <td style="padding: 10px; border: 1px solid #ddd;">${new Date(now).toLocaleString("en-US", {timeZone: "Asia/Riyadh"})}</td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 10px; border: 1px solid #ddd;"><strong>Status:</strong></td>
                                        <td style="padding: 10px; border: 1px solid #ddd; color: ${statusColor}; font-weight: bold;">${statusText}</td>
                                    </tr>
                                </table>
                                
                                <div style="text-align: center; margin: 30px 0;">
                                    <a href="https://YOUR-FIREBASE-APP.web.app" class="button">🔍 View Dashboard</a>
                                </div>
                                
                                <p style="color: #e74c3c; font-weight: bold;">⚠️ Please check the room temperature immediately.</p>
                            </div>
                            <div class="footer">
                                <p>This is an automated message from your Room Monitoring System.</p>
                                <p>© ${new Date().getFullYear()} Room Monitor</p>
                            </div>
                        </div>
                    </body>
                    </html>
                `,
      };

      try {
        // Send the email
        const info = await transporter.sendMail(mailOptions);
        console.log("✅ Alert emails sent successfully:", info.response);

        // Log the email in database for history
        await admin
          .database()
          .ref("email_logs")
          .push({
            temp: newTemp,
            sentAt: now,
            status: "sent",
            recipients: ALERT_EMAILS.join(", "),
            messageId: info.messageId,
            type: newTemp > 24 ? "hot" : "cold",
          });

        // Update last alert status
        await admin
          .database()
          .ref("last_alert")
          .set({
            temp: newTemp,
            timestamp: now,
            status: "danger",
            type: newTemp > 24 ? "hot" : "cold",
          });
      } catch (error) {
        console.error("❌ Error sending email:", error);

        // Log the failure
        await admin
          .database()
          .ref("email_logs")
          .push({
            temp: newTemp,
            sentAt: now,
            status: "failed",
            error: error.message,
            recipients: ALERT_EMAILS.join(", "),
          });
      }
    } else {
      console.log("✅ Temperature is normal, no email needed");

      // Update normal status
      await admin.database().ref("last_alert").set({
        temp: newTemp,
        timestamp: now,
        status: "normal",
      });
    }

    return null;
  });

// =============================================
// 📊 OPTIONAL: Daily Report Function
// Sends a summary email every day at 8 PM
// =============================================
exports.sendDailyReport = functions.pubsub
  .schedule("0 20 * * *") // Runs every day at 8:00 PM
  .timeZone("Asia/Riyadh") // Saudi Arabia time zone
  .onRun(async (context) => {
    console.log("📊 Generating daily report...");

    // Get last 24 hours of temperature readings
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;

    const snapshot = await admin
      .database()
      .ref("sensors/temperature")
      .orderByKey()
      .startAt(String(oneDayAgo))
      .limitToLast(24) // Last 24 readings
      .once("value");

    const readings = [];
    let maxTemp = -100;
    let minTemp = 100;
    let dangerCount = 0;

    snapshot.forEach((child) => {
      const temp = child.val();
      const time = new Date(parseInt(child.key)).toLocaleString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });

      readings.push({temp, time});

      // Calculate statistics
      maxTemp = Math.max(maxTemp, temp);
      minTemp = Math.min(minTemp, temp);
      if (temp > 24 || temp < 20) dangerCount++;
    });

    // Prepare report email
    const reportHTML = `
            <h2>📊 Daily Temperature Report</h2>
            <p>Report for: ${new Date().toLocaleDateString("en-US", {weekday: "long", year: "numeric", month: "long", day: "numeric"})}</p>
            
            <h3>📈 Summary</h3>
            <ul>
                <li><strong>Maximum Temperature:</strong> ${maxTemp}°C</li>
                <li><strong>Minimum Temperature:</strong> ${minTemp}°C</li>
                <li><strong>Average Temperature:</strong> ${(readings.reduce((sum, r) => sum + r.temp, 0) / readings.length).toFixed(1)}°C</li>
                <li><strong>Danger Events:</strong> ${dangerCount}</li>
            </ul>
            
            <h3>⏱️ Last 24 Readings</h3>
            <table style="width: 100%; border-collapse: collapse;">
                <tr style="background: #f2f2f2;">
                    <th style="padding: 8px; border: 1px solid #ddd;">Time</th>
                    <th style="padding: 8px; border: 1px solid #ddd;">Temperature</th>
                    <th style="padding: 8px; border: 1px solid #ddd;">Status</th>
                </tr>
                ${readings
    .map(
      (r) => `
                    <tr>
                        <td style="padding: 8px; border: 1px solid #ddd;">${r.time}</td>
                        <td style="padding: 8px; border: 1px solid #ddd;">${r.temp}°C</td>
                        <td style="padding: 8px; border: 1px solid #ddd; color: ${r.temp > 24 || r.temp < 20 ? "#e74c3c" : "#27ae60"};">
                            ${r.temp > 24 || r.temp < 20 ? "⚠️ Danger" : "✅ Normal"}
                        </td>
                    </tr>
                `,
    )
    .join("")}
            </table>
            
            <p style="margin-top: 20px;">This is an automated daily report from your Room Monitor system.</p>
        `;

    const mailOptions = {
      from: "\"🏠 Room Monitor\" <reports@yourmonitor.com>",
      to: ALERT_EMAILS.join(", "),
      subject: `📊 Daily Temperature Report - ${new Date().toLocaleDateString()}`,
      html: reportHTML,
    };

    try {
      await transporter.sendMail(mailOptions);
      console.log("✅ Daily report sent successfully");

      await admin
        .database()
        .ref("daily_reports")
        .push({
          date: new Date().toLocaleDateString(),
          sentAt: Date.now(),
          stats: {
            max: maxTemp,
            min: minTemp,
            avg: (
              readings.reduce((sum, r) => sum + r.temp, 0) / readings.length
            ).toFixed(1),
            dangerCount,
          },
        });
    } catch (error) {
      console.error("❌ Error sending daily report:", error);
    }

    return null;
  });
