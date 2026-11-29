import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { sendInvoiceEmail, sendBookingVoucherEmail } from '../utils/emailService';

describe('email service templates and dispatch', () => {
  test('sendInvoiceEmail safely renders and mocks when SMTP credentials are unset', async () => {
    const prevUser = process.env.SMTP_USER;
    const prevPass = process.env.SMTP_PASS;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    try {
      const res = await sendInvoiceEmail({
        toEmail: 'customer@example.com',
        recipientName: 'Rahul Sharma',
        invoiceNumber: 'INV-2026-001',
        totalAmount: 45000,
        paidAmount: 20000,
        dueDate: '2026-12-15',
        destination: 'Goa Holiday Package',
        items: [
          { description: '4N Luxury Beach Resort Stay', quantity: 1, unitPrice: 30000, amount: 30000 },
          { description: 'Airport Transfers & Sightseeing Cab', quantity: 1, unitPrice: 15000, amount: 15000 },
        ],
        organizationName: 'GrowMe Travels',
        status: 'partial',
        notes: 'Includes breakfast and water sports voucher.',
      });

      assert.equal(res.success, true);
      assert.equal(res.mocked, true);
      assert.ok(res.messageId?.startsWith('mock-inv-'));
    } finally {
      if (prevUser) process.env.SMTP_USER = prevUser;
      if (prevPass) process.env.SMTP_PASS = prevPass;
    }
  });

  test('sendBookingVoucherEmail safely renders and mocks when SMTP credentials are unset', async () => {
    const prevUser = process.env.SMTP_USER;
    const prevPass = process.env.SMTP_PASS;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    try {
      const res = await sendBookingVoucherEmail({
        toEmail: 'customer@example.com',
        recipientName: 'Anita Roy',
        bookingId: '64a1b2c3d4e5f6a7b8c9d0e1',
        destination: 'Kashmir Paradise Tour',
        departure: '2026-12-20',
        returnDate: '2026-12-27',
        travellers: 2,
        status: 'Confirmed',
        totalAmount: 60000,
        amountPaid: 60000,
        packageTitle: '7D/6N Kashmir Honeymoon Special',
        organizationName: 'GrowMe Travels',
        customMessage: 'Driver details will be shared 12 hours prior to departure.',
      });

      assert.equal(res.success, true);
      assert.equal(res.mocked, true);
      assert.ok(res.messageId?.startsWith('mock-voucher-'));
    } finally {
      if (prevUser) process.env.SMTP_USER = prevUser;
      if (prevPass) process.env.SMTP_PASS = prevPass;
    }
  });
});
