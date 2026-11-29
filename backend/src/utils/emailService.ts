import nodemailer from 'nodemailer';

// Create reusable transporter object using SMTP transport
const createTransporter = () => {
  const service = process.env.SMTP_SERVICE;
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '465', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (service === 'gmail') {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user,
        pass,
      },
    });
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass,
    },
  });
};

/**
 * Sends a branded password reset OTP email
 */
export const sendPasswordResetOtpEmail = async (
  toEmail: string,
  otp: string,
  recipientName?: string
): Promise<{ success: boolean; messageId?: string; error?: string }> => {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      return { success: false, error: 'Password reset email is not configured.' };
    }
    const transporter = createTransporter();
    const fromAddress = process.env.EMAIL_FROM || { name: 'GrowMe', address: process.env.SMTP_USER };

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset OTP - GrowMe</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; padding: 40px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04);">
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #43336B 0%, #2A1D4E 100%); padding: 32px 30px; text-align: center;">
              <h1 style="margin: 0; font-size: 24px; font-weight: 700; color: #FFFFFF; letter-spacing: 0.5px;">GrowMe</h1>
              <p style="margin: 6px 0 0; font-size: 13px; color: #E9D5FF; text-transform: uppercase; letter-spacing: 1.5px;">GrowMe CRM Security</p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 36px 32px 28px;">
              <h2 style="margin: 0 0 12px; font-size: 20px; font-weight: 600; color: #1E293B;">Password Reset Request</h2>
              <p style="margin: 0 0 20px; font-size: 14px; line-height: 22px; color: #64748B;">
                Hello${recipientName ? ` <strong>${recipientName}</strong>` : ''},<br>
                We received a request to reset your password. Use the verification code below to complete the reset:
              </p>

              <!-- OTP Box -->
              <div style="background-color: #F3F4F6; border: 1.5px dashed #6D4FA8; border-radius: 12px; padding: 22px 16px; text-align: center; margin: 24px 0;">
                <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; color: #6D4FA8; font-weight: 600; margin-bottom: 8px;">One-Time Verification Code</div>
                <div style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #43336B; font-family: 'Courier New', Courier, monospace;">${otp}</div>
              </div>

              <!-- Alert Info -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FEF3C7; border-left: 4px solid #F59E0B; border-radius: 6px; margin: 20px 0;">
                <tr>
                  <td style="padding: 12px 14px; font-size: 13px; color: #92400E; line-height: 18px;">
                    <strong>Notice:</strong> This OTP is valid for <strong>10 minutes</strong>. Never share this code with anyone.
                  </td>
                </tr>
              </table>

              <p style="margin: 20px 0 0; font-size: 13px; line-height: 20px; color: #94A3B8;">
                If you did not request this password reset, please ignore this email or review your account security immediately.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="border-top: 1px solid #F1F5F9; padding: 20px 32px; background-color: #FAFAFA; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #94A3B8;">
                &copy; ${new Date().getFullYear()} GrowMe. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const info = await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject: `${otp} is your GrowMe password reset code`,
      text: `Your GrowMe password reset verification code is: ${otp}. It will expire in 10 minutes. If you did not request this, please ignore this email.`,
      html: htmlContent,
    });

    console.log(`[Email Service] Password reset OTP sent to ${toEmail}. MessageId: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error: any) {
    console.error('[Email Service Error]:', error);
    return { success: false, error: error?.message || 'Failed to send OTP email' };
  }
};

/**
 * Sends a branded Tax Invoice email to a customer
 */
export interface SendInvoiceEmailParams {
  toEmail: string;
  recipientName: string;
  invoiceNumber: string;
  totalAmount: number;
  paidAmount: number;
  dueDate?: string;
  issueDate?: string;
  destination: string;
  items?: Array<{ description: string; quantity: number; unitPrice: number; amount: number }>;
  organizationName?: string;
  currency?: string;
  customMessage?: string;
  status: string;
  notes?: string;
}

export const sendInvoiceEmail = async (
  params: SendInvoiceEmailParams
): Promise<{ success: boolean; messageId?: string; mocked?: boolean; error?: string }> => {
  const {
    toEmail,
    recipientName,
    invoiceNumber,
    totalAmount,
    paidAmount,
    dueDate,
    issueDate,
    destination,
    items = [],
    organizationName = 'GrowMe Travel CRM',
    currency = 'INR',
    customMessage,
    status,
    notes,
  } = params;

  const currencySymbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';
  const balanceDue = Math.max(0, totalAmount - (paidAmount || 0));
  const isPaid = status === 'paid' || balanceDue <= 0;

  const rowsHtml = items.length > 0
    ? items.map(item => `
      <tr>
        <td style="padding: 10px 14px; border-bottom: 1px solid #E2E8F0; font-size: 13px; color: #334155;">${item.description}</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #E2E8F0; font-size: 13px; color: #334155; text-align: center;">${item.quantity}</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #E2E8F0; font-size: 13px; color: #334155; text-align: right;">${currencySymbol}${item.unitPrice.toLocaleString('en-IN')}</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #E2E8F0; font-size: 13px; color: #0F172A; font-weight: 600; text-align: right;">${currencySymbol}${item.amount.toLocaleString('en-IN')}</td>
      </tr>
    `).join('')
    : `
      <tr>
        <td colspan="3" style="padding: 12px 14px; border-bottom: 1px solid #E2E8F0; font-size: 13px; color: #334155;">${destination} (Tour Operator Package & Services)</td>
        <td style="padding: 12px 14px; border-bottom: 1px solid #E2E8F0; font-size: 13px; color: #0F172A; font-weight: 600; text-align: right;">${currencySymbol}${totalAmount.toLocaleString('en-IN')}</td>
      </tr>
    `;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Invoice ${invoiceNumber} - ${organizationName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 600px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.06);">
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #43336B 0%, #2A1D4E 100%); padding: 32px 30px; text-align: left;">
              <table role="presentation" width="100%">
                <tr>
                  <td>
                    <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #FFFFFF; letter-spacing: 0.5px;">${organizationName}</h1>
                    <p style="margin: 4px 0 0; font-size: 13px; color: #E9D5FF;">Travel & Holiday Management</p>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; background: ${isPaid ? '#DCFCE7' : '#FEF3C7'}; color: ${isPaid ? '#166534' : '#92400E'};">
                      ${status.toUpperCase()}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Invoice Details Card -->
          <tr>
            <td style="padding: 28px 30px 20px;">
              <table role="presentation" width="100%">
                <tr>
                  <td style="vertical-align: top;">
                    <p style="margin: 0 0 4px; font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.5px;">BILLED TO</p>
                    <p style="margin: 0; font-size: 16px; font-weight: 700; color: #1E293B;">${recipientName}</p>
                    <p style="margin: 3px 0 0; font-size: 13px; color: #64748B;">${toEmail}</p>
                  </td>
                  <td align="right" style="vertical-align: top;">
                    <p style="margin: 0 0 4px; font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.5px;">INVOICE NUMBER</p>
                    <p style="margin: 0; font-size: 16px; font-weight: 800; color: #43336B;">${invoiceNumber}</p>
                    ${issueDate ? `<p style="margin: 3px 0 0; font-size: 12px; color: #64748B;">Date: ${issueDate}</p>` : ''}
                    ${dueDate ? `<p style="margin: 1px 0 0; font-size: 12px; color: #DC2626; font-weight: 600;">Due: ${dueDate}</p>` : ''}
                  </td>
                </tr>
              </table>

              ${customMessage ? `
                <div style="background-color: #F8FAFC; border-left: 3px solid #6D4FA8; border-radius: 4px; padding: 12px 14px; margin: 20px 0 10px; font-size: 13px; color: #475569; line-height: 20px;">
                  ${customMessage}
                </div>
              ` : ''}

              <!-- Itemized Breakdown -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 22px 0 14px; border: 1px solid #E2E8F0; border-radius: 10px; overflow: hidden;">
                <thead>
                  <tr style="background-color: #F1F5F9; text-align: left;">
                    <th style="padding: 10px 14px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase;">Description</th>
                    <th style="padding: 10px 14px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; text-align: center;">Qty</th>
                    <th style="padding: 10px 14px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; text-align: right;">Rate</th>
                    <th style="padding: 10px 14px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; text-align: right;">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                </tbody>
              </table>

              <!-- Totals Box -->
              <table role="presentation" width="100%" style="margin-top: 10px;">
                <tr>
                  <td width="50%"></td>
                  <td width="50%">
                    <table role="presentation" width="100%" style="font-size: 13px;">
                      <tr>
                        <td style="padding: 4px 0; color: #64748B;">Total Amount:</td>
                        <td align="right" style="padding: 4px 0; font-weight: 700; color: #1E293B;">${currencySymbol}${totalAmount.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td style="padding: 4px 0; color: #16A34A;">Amount Paid:</td>
                        <td align="right" style="padding: 4px 0; font-weight: 700; color: #16A34A;">${currencySymbol}${(paidAmount || 0).toLocaleString('en-IN')}</td>
                      </tr>
                      <tr style="border-top: 2px solid #E2E8F0;">
                        <td style="padding: 8px 0; font-size: 15px; font-weight: 800; color: #0F172A;">Balance Due:</td>
                        <td align="right" style="padding: 8px 0; font-size: 16px; font-weight: 800; color: ${balanceDue > 0 ? '#DC2626' : '#16A34A'};">
                          ${currencySymbol}${balanceDue.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              ${notes ? `
                <div style="margin-top: 20px; padding: 12px; background-color: #FAFAFA; border-radius: 8px; font-size: 12px; color: #64748B;">
                  <strong style="color: #334155;">Notes & Terms:</strong> ${notes}
                </div>
              ` : ''}

              <div style="text-align: center; margin: 30px 0 10px;">
                <p style="margin: 0 0 10px; font-size: 13px; color: #64748B;">Thank you for your business with ${organizationName}!</p>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="border-top: 1px solid #F1F5F9; padding: 18px 30px; background-color: #FAFAFA; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #94A3B8;">
                This is an automated invoice issued by ${organizationName}. If you have questions regarding payment, please reply to this email.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  // Safe fallback if SMTP credentials are not yet configured in .env
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`[Email Service Mock] Invoice ${invoiceNumber} rendered for ${toEmail} (Total: ${currencySymbol}${totalAmount}, Balance: ${currencySymbol}${balanceDue}). To transmit real emails, set SMTP_USER and SMTP_PASS in backend/.env.`);
    return {
      success: true,
      mocked: true,
      messageId: `mock-inv-${Date.now()}`,
    };
  }

  try {
    const transporter = createTransporter();
    const fromAddress = process.env.EMAIL_FROM || { name: organizationName, address: process.env.SMTP_USER };

    const info = await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject: `Invoice ${invoiceNumber} from ${organizationName}`,
      text: `Hello ${recipientName},\n\nPlease find your tax invoice ${invoiceNumber} for ${destination}.\nTotal Amount: ${currencySymbol}${totalAmount}\nAmount Paid: ${currencySymbol}${paidAmount}\nBalance Due: ${currencySymbol}${balanceDue}\nDue Date: ${dueDate || 'Immediate'}\n\nThank you,\n${organizationName}`,
      html: htmlContent,
    });

    console.log(`[Email Service] Invoice ${invoiceNumber} sent to ${toEmail}. MessageId: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error: any) {
    console.error('[Email Service Error sending invoice]:', error);
    return { success: false, error: error?.message || 'Failed to send invoice email' };
  }
};

/**
 * Sends a branded Booking Confirmation / Travel Voucher email to a customer
 */
export interface SendBookingVoucherEmailParams {
  toEmail: string;
  recipientName: string;
  bookingId: string;
  destination: string;
  departure: string;
  returnDate?: string;
  travellers: number;
  status: string;
  totalAmount: number;
  amountPaid: number;
  packageTitle?: string;
  organizationName?: string;
  currency?: string;
  customMessage?: string;
  notes?: string;
}

export const sendBookingVoucherEmail = async (
  params: SendBookingVoucherEmailParams
): Promise<{ success: boolean; messageId?: string; mocked?: boolean; error?: string }> => {
  const {
    toEmail,
    recipientName,
    bookingId,
    destination,
    departure,
    returnDate,
    travellers,
    status,
    totalAmount,
    amountPaid,
    packageTitle,
    organizationName = 'GrowMe Travel CRM',
    currency = 'INR',
    customMessage,
    notes,
  } = params;

  const currencySymbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';
  const balanceDue = Math.max(0, totalAmount - (amountPaid || 0));

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Travel Voucher & Booking Confirmation - ${destination}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8FAFC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 600px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.06);">
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #10B981 0%, #047857 100%); padding: 32px 30px; text-align: left;">
              <table role="presentation" width="100%">
                <tr>
                  <td>
                    <p style="margin: 0; font-size: 12px; font-weight: 700; color: #D1FAE5; text-transform: uppercase; letter-spacing: 1.5px;">TRAVEL VOUCHER & CONFIRMATION</p>
                    <h1 style="margin: 4px 0 0; font-size: 24px; font-weight: 800; color: #FFFFFF; letter-spacing: 0.5px;">${destination}</h1>
                    <p style="margin: 4px 0 0; font-size: 13px; color: #E6FFFA;">Organized by ${organizationName}</p>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; background: #FFFFFF; color: #047857;">
                      ${status.toUpperCase()}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Booking Content -->
          <tr>
            <td style="padding: 28px 30px 20px;">
              <p style="margin: 0 0 16px; font-size: 15px; color: #334155;">
                Dear <strong>${recipientName}</strong>,<br>
                Your travel booking is confirmed! Below are your booking itinerary details and payment receipt voucher.
              </p>

              ${customMessage ? `
                <div style="background-color: #F0FDF4; border-left: 3px solid #10B981; border-radius: 4px; padding: 12px 14px; margin: 16px 0 20px; font-size: 13px; color: #166534; line-height: 20px;">
                  ${customMessage}
                </div>
              ` : ''}

              <!-- Travel Highlights Grid -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; margin-bottom: 24px;">
                <tr>
                  <td style="padding: 16px; border-bottom: 1px solid #E2E8F0; width: 50%;">
                    <p style="margin: 0 0 4px; font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase;">BOOKING ID</p>
                    <p style="margin: 0; font-size: 14px; font-weight: 700; color: #047857;">#${bookingId.slice(-8).toUpperCase()}</p>
                  </td>
                  <td style="padding: 16px; border-bottom: 1px solid #E2E8F0; width: 50%;">
                    <p style="margin: 0 0 4px; font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase;">TRAVELLERS</p>
                    <p style="margin: 0; font-size: 14px; font-weight: 700; color: #1E293B;">${travellers} Passenger${travellers > 1 ? 's' : ''}</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding: 16px; width: 50%;">
                    <p style="margin: 0 0 4px; font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase;">DEPARTURE DATE</p>
                    <p style="margin: 0; font-size: 14px; font-weight: 700; color: #1E293B;">${departure || 'To be confirmed'}</p>
                  </td>
                  <td style="padding: 16px; width: 50%;">
                    <p style="margin: 0 0 4px; font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase;">RETURN DATE</p>
                    <p style="margin: 0; font-size: 14px; font-weight: 700; color: #1E293B;">${returnDate || 'Open return'}</p>
                  </td>
                </tr>
                ${packageTitle ? `
                <tr>
                  <td colspan="2" style="padding: 14px 16px; border-top: 1px solid #E2E8F0; background-color: #F1F5F9;">
                    <p style="margin: 0 0 2px; font-size: 11px; font-weight: 700; color: #64748B; text-transform: uppercase;">PACKAGE SELECTED</p>
                    <p style="margin: 0; font-size: 13px; font-weight: 700; color: #0F172A;">${packageTitle}</p>
                  </td>
                </tr>
                ` : ''}
              </table>

              <!-- Payment Summary -->
              <h3 style="margin: 0 0 12px; font-size: 14px; font-weight: 700; color: #1E293B; text-transform: uppercase; letter-spacing: 0.5px;">Payment Summary</h3>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 24px; font-size: 13px;">
                <tr>
                  <td style="padding: 6px 0; color: #64748B;">Total Trip Fare:</td>
                  <td align="right" style="padding: 6px 0; font-weight: 700; color: #1E293B;">${currencySymbol}${totalAmount.toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; color: #16A34A;">Amount Paid:</td>
                  <td align="right" style="padding: 6px 0; font-weight: 700; color: #16A34A;">${currencySymbol}${amountPaid.toLocaleString('en-IN')}</td>
                </tr>
                <tr style="border-top: 1px solid #E2E8F0;">
                  <td style="padding: 10px 0; font-size: 14px; font-weight: 800; color: #1E293B;">Balance Due:</td>
                  <td align="right" style="padding: 10px 0; font-size: 15px; font-weight: 800; color: ${balanceDue > 0 ? '#DC2626' : '#16A34A'};">
                    ${currencySymbol}${balanceDue.toLocaleString('en-IN')}
                  </td>
                </tr>
              </table>

              ${notes ? `
                <div style="margin-bottom: 20px; padding: 12px; background-color: #FAFAFA; border-radius: 8px; font-size: 12px; color: #64748B;">
                  <strong style="color: #334155;">Important Travel Instructions:</strong> ${notes}
                </div>
              ` : ''}

              <p style="margin: 20px 0 0; font-size: 13px; color: #64748B; text-align: center;">
                Have questions before your trip? Reach out anytime at our agency help desk. Have a wonderful journey! ✈️
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="border-top: 1px solid #F1F5F9; padding: 18px 30px; background-color: #FAFAFA; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #94A3B8;">
                &copy; ${new Date().getFullYear()} ${organizationName}. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`[Email Service Mock] Booking voucher rendered for ${toEmail} (Destination: ${destination}, Pax: ${travellers}, Paid: ${currencySymbol}${amountPaid}). To transmit real emails, set SMTP_USER and SMTP_PASS in backend/.env.`);
    return {
      success: true,
      mocked: true,
      messageId: `mock-voucher-${Date.now()}`,
    };
  }

  try {
    const transporter = createTransporter();
    const fromAddress = process.env.EMAIL_FROM || { name: organizationName, address: process.env.SMTP_USER };

    const info = await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject: `Booking Confirmation & Voucher: ${destination} (${organizationName})`,
      text: `Hello ${recipientName},\n\nYour booking for ${destination} is confirmed!\nBooking Ref: #${bookingId.slice(-8).toUpperCase()}\nDeparture: ${departure}\nTravellers: ${travellers} Pax\nTotal: ${currencySymbol}${totalAmount}\nPaid: ${currencySymbol}${amountPaid}\nBalance: ${currencySymbol}${balanceDue}\n\nThank you for choosing ${organizationName}!`,
      html: htmlContent,
    });

    console.log(`[Email Service] Booking voucher sent to ${toEmail}. MessageId: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error: any) {
    console.error('[Email Service Error sending booking voucher]:', error);
    return { success: false, error: error?.message || 'Failed to send booking voucher email' };
  }
};
