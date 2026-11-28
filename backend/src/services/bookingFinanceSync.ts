import { Types } from 'mongoose';
import { Invoice, IInvoice } from '../models/Invoice';
import { BookingModel, IBooking } from '../models/Booking';
import { reconcileConfirmedBooking } from './leadLifecycle';

/**
 * Auto-detect matching Booking if linkedBookingId is not explicitly provided
 */
export async function autoDetectBookingForInvoice(
  organizationId: Types.ObjectId | string | undefined,
  customerPhone?: string,
  customerName?: string,
  destination?: string
): Promise<string | undefined> {
  if (!organizationId) return undefined;
  try {
    const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;

    // 1. Try matching by phone number (last 10 digits)
    if (customerPhone && customerPhone.trim()) {
      const cleanPhone = customerPhone.replace(/\D/g, '');
      if (cleanPhone.length >= 10) {
        const phoneRegex = new RegExp(cleanPhone.slice(-10));
        const booking = await BookingModel.findOne({
          organizationId: orgId,
          phone: { $regex: phoneRegex },
          status: { $ne: 'Cancelled' },
        }).sort({ createdAt: -1 });

        if (booking) return booking._id.toString();
      }
    }

    // 2. Try matching by customerName + destination
    if (customerName && destination) {
      const booking = await BookingModel.findOne({
        organizationId: orgId,
        customerName: { $regex: new RegExp(`^${customerName.trim()}$`, 'i') },
        destination: { $regex: new RegExp(destination.trim(), 'i') },
        status: { $ne: 'Cancelled' },
      }).sort({ createdAt: -1 });

      if (booking) return booking._id.toString();
    }

    return undefined;
  } catch (err) {
    console.error('[FinanceSync] autoDetectBookingForInvoice error:', err);
    return undefined;
  }
}

/**
 * Reconciles and syncs Booking amountPaid and status from all its linked Invoices
 */
export async function syncBookingFromInvoices(
  bookingId: string | Types.ObjectId | undefined,
  organizationId: Types.ObjectId | string | undefined
): Promise<{ success: boolean; amountPaid?: number; bookingStatus?: string }> {
  if (!bookingId || !organizationId) {
    return { success: false };
  }

  try {
    const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;
    const bIdStr = bookingId.toString();

    // 1. Find all invoices linked to this booking
    const invoices = await Invoice.find({
      organizationId: orgId,
      linkedBookingId: bIdStr,
    });

    // 2. Sum up total paid amount across all invoices
    const totalPaid = invoices.reduce((sum, inv) => sum + (Number(inv.paidAmount) || 0), 0);

    // 3. Find and update the linked booking
    const booking = await BookingModel.findOne({
      _id: new Types.ObjectId(bIdStr),
      organizationId: orgId,
    });

    if (!booking) {
      return { success: false };
    }

    booking.amountPaid = totalPaid;

    // Auto-confirm booking if full payment is collected and status is still Pending
    if (booking.amountPaid >= booking.totalAmount && booking.totalAmount > 0 && booking.status === 'Pending') {
      booking.status = 'Confirmed';

      // If this booking has an associated lead, also reconcile lead stage to 'Won'
      try {
        await reconcileConfirmedBooking(
          {
            _id: booking._id,
            organizationId: booking.organizationId,
            leadId: booking.leadId,
            status: booking.status,
          },
          'Auto-reconciled from Invoice full payment'
        );
      } catch (err) {
        console.warn('[FinanceSync] Lead stage reconcile note:', err);
      }
    }

    await booking.save();
    console.log(`[FinanceSync] Booking ${bIdStr} synced: amountPaid=${totalPaid}, status=${booking.status}`);

    return {
      success: true,
      amountPaid: totalPaid,
      bookingStatus: booking.status,
    };
  } catch (error) {
    console.error('[FinanceSync] syncBookingFromInvoices error:', error);
    return { success: false };
  }
}
