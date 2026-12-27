export const passwordResetEmail = (otp, expiresInSeconds) => {
  const expiryMinutes = Math.ceil(expiresInSeconds / 60);
  const expiryText = `${expiryMinutes} ${expiryMinutes === 1 ? 'minute' : 'minutes'}`;

  return {
    subject: 'Your Nimra password reset code',
    text: [
      'We received a request to reset your Nimra account password.',
      `Your verification code is: ${otp}`,
      `This code expires in ${expiryText}. If you did not request a password reset, you can ignore this email.`,
      'Nimra Support',
    ].join('\n\n'),
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f4f6f8;font-family:Arial,sans-serif;color:#253247">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:8px">
            <tr>
              <td style="padding:36px">
                <h1 style="margin:0 0 20px;font-size:22px;color:#183153">Password reset</h1>
                <p style="font-size:15px;line-height:1.6">We received a request to reset your Nimra account password. Use the verification code below to continue.</p>
                <p style="margin:28px 0;padding:18px;background:#f4f6f8;border-radius:6px;text-align:center;font-size:30px;font-weight:bold;letter-spacing:8px;color:#183153">${otp}</p>
                <p style="font-size:14px;line-height:1.6">This code expires in ${expiryText}. For your security, do not share this code with anyone.</p>
                <p style="font-size:14px;line-height:1.6">If you did not request a password reset, you can ignore this email.</p>
                <p style="margin:28px 0 0;font-size:14px">Regards,<br><strong>Nimra Support</strong></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
};
