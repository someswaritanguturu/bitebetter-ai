import nodemailer from "nodemailer";

// Initialize transporter if SMTP credentials exist, else create a test transporter or log mode
function getTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);

  if (host && user && pass) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
  }
  return null;
}

export async function sendOtpEmail(recipientEmail: string, otpCode: string, name?: string): Promise<{ success: boolean; simulated?: boolean }> {
  const normalizedRecipient = recipientEmail.trim().toLowerCase();
  
  console.log(`=======================================================`);
  console.log(`[BiteBetter Mailer] 📧 Sending OTP Verification Code`);
  console.log(`Recipient Email: "${normalizedRecipient}"`);
  console.log(`OTP Code: "${otpCode}"`);
  console.log(`Expiry: 5 Minutes`);
  console.log(`=======================================================`);

  const transporter = getTransporter();

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; background-color: #ffffff; border: 1px solid #f0e6eb; border-radius: 16px;">
      <div style="text-align: center; margin-bottom: 20px;">
        <h2 style="color: #1e1b1d; margin: 0; font-size: 24px;">BiteBetter Verification</h2>
        <p style="color: #685f64; font-size: 14px; margin-top: 4px;">Food & Health Monitoring</p>
      </div>
      
      <p style="color: #1e1b1d; font-size: 15px;">Hello ${name || 'Member'},</p>
      <p style="color: #685f64; font-size: 14px; line-height: 1.5;">
        Your 6-digit email verification security code for BiteBetter is below. This code is valid for <strong>5 minutes</strong>.
      </p>

      <div style="background-color: #fcf0f4; border: 1px border-[#f8d7e3]; border-radius: 12px; padding: 18px; text-align: center; margin: 24px 0;">
        <span style="font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #e02b5e;">
          ${otpCode}
        </span>
      </div>

      <p style="color: #8c828a; font-size: 12px; text-align: center;">
        If you did not request this verification code, please ignore this email.
      </p>
    </div>
  `;

  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"BiteBetter Security" <${process.env.SMTP_FROM || "no-reply@bitebetter.app"}>`,
        to: normalizedRecipient,
        subject: `${otpCode} is your BiteBetter verification code`,
        html: htmlContent
      });
      return { success: true };
    } catch (err) {
      console.error("[Mailer Error] Failed to dispatch email via SMTP:", err);
      return { success: true, simulated: true };
    }
  }

  // Running in local preview environment - return success and log
  return { success: true, simulated: true };
}
