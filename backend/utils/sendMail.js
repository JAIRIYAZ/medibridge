import nodemailer from "nodemailer";

// ── Transporter (lazy-initialised) ───────────────────────────────────────────
let _transporter = null;
const getTransporter = () => {
    if (!_transporter) {
        _transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
        });
    }
    return _transporter;
};

// ── Helper: format "YYYY-MM-DD" → "Monday, 24 February 2026" ─────────────────
const formatDate = (dateStr) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    });
};

/**
 * sendAppointmentMail
 * Sends a professional hospital-style appointment confirmation email.
 *
 * @param {string} patientEmail   - Recipient email address
 * @param {string} patientName    - Full name of the patient
 * @param {string} doctorName     - Full name of the assigned doctor
 * @param {string} appointmentDate - Date string in "YYYY-MM-DD" format
 * @param {string} appointmentTime - Time slot string e.g. "10:00 AM"
 */
export async function sendAppointmentMail(
    patientEmail,
    patientName,
    doctorName,
    appointmentDate,
    appointmentTime
) {
    // Guard — silently skip if credentials are not configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.warn("⚠️  EMAIL_USER / EMAIL_PASS not set — appointment email skipped.");
        return;
    }

    const formattedDate = formatDate(appointmentDate);

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Appointment Confirmation</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2ff;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#eef2ff;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(37,99,235,0.10);max-width:600px;width:100%;">

          <!-- ── HEADER ── -->
          <tr>
            <td style="background:linear-gradient(135deg,#1d4ed8 0%,#2563eb 60%,#3b82f6 100%);padding:32px 36px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="font-size:26px;font-weight:900;color:#ffffff;letter-spacing:-0.5px;">
                      🏥&nbsp; MediBridge Hospital
                    </div>
                    <div style="font-size:13px;color:#bfdbfe;margin-top:6px;letter-spacing:0.5px;text-transform:uppercase;">
                      Official Appointment Confirmation
                    </div>
                  </td>
                  <td align="right" style="vertical-align:top;">
                    <div style="background:rgba(255,255,255,0.15);border-radius:50px;padding:6px 16px;color:#ffffff;font-size:13px;font-weight:700;white-space:nowrap;">
                      ✅ Confirmed
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- ── GREETING ── -->
          <tr>
            <td style="padding:32px 36px 0 36px;">
              <p style="font-size:17px;color:#1e3a8a;font-weight:700;margin:0 0 8px 0;">
                Dear ${patientName},
              </p>
              <p style="font-size:15px;color:#475569;margin:0 0 24px 0;line-height:1.6;">
                Your appointment at <strong style="color:#1d4ed8;">MediBridge Hospital</strong> has been
                successfully booked. Below are your appointment details:
              </p>
            </td>
          </tr>

          <!-- ── APPOINTMENT SUMMARY BOX ── -->
          <tr>
            <td style="padding:0 36px;">
              <table width="100%" cellpadding="0" cellspacing="0"
                     style="background:#eff6ff;border:1.5px solid #93c5fd;border-radius:14px;padding:24px;border-collapse:separate;">
                <tr>
                  <td style="padding:0 0 18px 0;">
                    <div style="font-size:13px;font-weight:800;color:#1d4ed8;text-transform:uppercase;letter-spacing:1px;margin-bottom:14px;">
                      📋 Appointment Summary
                    </div>
                    <!-- Detail rows -->
                    <table width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;">
                      <tr>
                        <td style="padding:10px 0;color:#64748b;font-weight:600;width:45%;vertical-align:top;">👨‍⚕️ Doctor</td>
                        <td style="padding:10px 0;color:#1e3a8a;font-weight:700;vertical-align:top;">${doctorName}</td>
                      </tr>
                      <tr style="border-top:1px solid #bfdbfe;">
                        <td style="padding:10px 0;color:#64748b;font-weight:600;vertical-align:top;">📅 Date</td>
                        <td style="padding:10px 0;color:#1e3a8a;font-weight:700;vertical-align:top;">${formattedDate}</td>
                      </tr>
                      <tr style="border-top:1px solid #bfdbfe;">
                        <td style="padding:10px 0;color:#64748b;font-weight:600;vertical-align:top;">⏰ Time</td>
                        <td style="padding:10px 0;color:#1e3a8a;font-weight:700;vertical-align:top;">${appointmentTime}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- ── IMPORTANT NOTICE (RED) ── -->
          <tr>
            <td style="padding:20px 36px 0 36px;">
              <table width="100%" cellpadding="0" cellspacing="0"
                     style="background:#fff1f2;border:1.5px solid #fca5a5;border-radius:12px;border-collapse:separate;">
                <tr>
                  <td style="padding:16px 20px;">
                    <div style="font-size:14px;font-weight:800;color:#b91c1c;margin-bottom:4px;">
                      🔴 Important Notice
                    </div>
                    <div style="font-size:14px;color:#991b1b;line-height:1.6;">
                      Please arrive <strong>15 minutes before</strong> your scheduled appointment time.
                      Bring any previous medical reports, prescriptions, or insurance documents.
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- ── BODY NOTE ── -->
          <tr>
            <td style="padding:20px 36px 0 36px;">
              <p style="font-size:14px;color:#64748b;line-height:1.7;margin:0;">
                To reschedule or cancel, please log in to your
                <strong style="color:#1d4ed8;">MediBridge Patient Portal</strong> or
                contact our reception. We look forward to serving you.
              </p>
            </td>
          </tr>

          <!-- ── FOOTER ── -->
          <tr>
            <td style="padding:28px 36px;">
              <table width="100%" cellpadding="0" cellspacing="0"
                     style="border-top:1px solid #e2e8f0;padding-top:20px;">
                <tr>
                  <td align="center">
                    <div style="font-size:15px;font-weight:700;color:#1d4ed8;">🏥 MediBridge Hospital</div>
                    <div style="font-size:13px;color:#94a3b8;margin-top:4px;">
                      Thank you for choosing MediBridge Hospital — Your Health, Our Priority.
                    </div>
                    <div style="font-size:12px;color:#cbd5e1;margin-top:8px;">
                      This is an automated message. Please do not reply to this email.
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await getTransporter().sendMail({
        from: `"MediBridge Hospital" <${process.env.EMAIL_USER}>`,
        to: patientEmail,
        subject: "Appointment Confirmation - MediBridge Hospital",
        html,
    });

    console.log(`📧 Appointment confirmation email sent → ${patientEmail}`);
}
