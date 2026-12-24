import { escapeHtml } from '../utils/escape-html';

export function paymentFailedTemplate(data: {
  organizationName: string;
  keepUntil: string;
  billingUrl: string;
}): { html: string; text: string } {
  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background-color:#f7f8f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;">
    <tr><td align="center">
      <table width="100%" style="max-width:560px;background:#fff;border-radius:12px;padding:40px;">
        <tr><td style="background:#3F449C;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
          <strong style="color:#fff;font-size:20px;">Teamloom</strong>
        </td></tr>
        <tr><td style="padding:32px;">
          <p style="color:#172B4D;font-size:15px;line-height:1.6;margin:0 0 16px;">The last payment for <strong>${escapeHtml(data.organizationName)}</strong> did not go through. Update your card by ${data.keepUntil} to keep your plan.</p>
          <a href="${data.billingUrl}" style="display:inline-block;background:#3F449C;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Open billing</a>
          <p style="color:#626F86;font-size:13px;margin-top:24px;">You get this email because you are an admin of this workspace.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  const text = `The last payment for ${data.organizationName} did not go through. Update your card by ${data.keepUntil} to keep your plan: ${data.billingUrl}`;
  return { html, text };
}
