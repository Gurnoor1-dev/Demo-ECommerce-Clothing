type VerificationCodeType = "sign-in" | "email-verification" | "forget-password";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

export async function sendVerificationCodeEmail({
  email,
  otp,
  type,
}: {
  email: string;
  otp: string;
  type: VerificationCodeType;
}) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || "GURNOOR Store";

  if (!apiKey || !senderEmail) {
    throw new Error("Brevo email is not configured. Set BREVO_API_KEY and BREVO_SENDER_EMAIL.");
  }

  const purpose =
    type === "email-verification"
      ? "verify your email address"
      : type === "forget-password"
        ? "reset your password"
        : "complete your sign-in";

  const safePurpose = escapeHtml(purpose);
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email }],
      subject: "Your GURNOOR verification code",
      textContent: `Your six-digit code to ${purpose} is ${otp}. It expires in 5 minutes. If you did not request this code, you can ignore this email.`,
      htmlContent: `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,sans-serif;color:#171717"><div style="max-width:520px;margin:32px auto;padding:32px;background:#fff;border:1px solid #e5e5e5"><p style="font-size:12px;letter-spacing:2px;color:#737373">GURNOOR STORE</p><h1 style="font-size:24px">Verify your email</h1><p style="color:#525252">Use this code to ${safePurpose}.</p><div style="margin:28px 0;padding:18px;background:#f5f5f5;text-align:center;font-size:32px;font-weight:700;letter-spacing:10px">${escapeHtml(otp)}</div><p style="font-size:13px;color:#737373">This code expires in 5 minutes. If you did not request it, you can ignore this email.</p></div></body></html>`,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const providerMessage = await response.text().catch(() => "");
    console.error("Brevo verification email failed", response.status, providerMessage.slice(0, 500));
    throw new Error("Unable to send the verification email. Please try again.");
  }
}
