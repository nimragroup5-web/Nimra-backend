import { passwordResetEmail } from '../templates/emails/passwordResetEmail.js';
import { emailVerificationEmail } from '../templates/emails/emailVerificationEmail.js';

const sendBrevoEmail = async (email, template, purpose) => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    const error = new Error(
      'BREVO_API_KEY and BREVO_SENDER_EMAIL must be configured to send email',
    );
    error.status = 500;
    throw error;
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: {
        name: process.env.BREVO_SENDER_NAME || 'Nimra',
        email: senderEmail,
      },
      to: [{ email }],
      subject: template.subject,
      htmlContent: template.html,
      textContent: template.text,
    }),
  });

  if (!response.ok) {
    const providerError = await response.json().catch(() => null);
    const providerCode =
      typeof providerError?.code === 'string' ? providerError.code : undefined;
    const providerMessage =
      typeof providerError?.message === 'string'
        ? providerError.message.replace(/[\r\n]/g, ' ').slice(0, 300)
        : undefined;
    console.error(`Brevo ${purpose} email failed`, {
      status: response.status,
      code: providerCode,
      ...(process.env.NODE_ENV === 'production' ? {} : { message: providerMessage }),
    });
    const details = [providerCode, providerMessage].filter(Boolean).join(': ');
    const message =
      process.env.NODE_ENV === 'production' || !details
        ? `Brevo could not send the ${purpose} email`
        : `Brevo could not send the ${purpose} email (HTTP ${response.status}: ${details})`;
    const error = new Error(message);
    error.status = 502;
    throw error;
  }
};

export const sendPasswordResetEmail = (email, otp, expiresInSeconds) =>
  sendBrevoEmail(email, passwordResetEmail(otp, expiresInSeconds), 'password reset');

export const sendEmailVerificationEmail = (email, otp, expiresInSeconds) =>
  sendBrevoEmail(
    email,
    emailVerificationEmail(otp, expiresInSeconds),
    'email verification',
  );
