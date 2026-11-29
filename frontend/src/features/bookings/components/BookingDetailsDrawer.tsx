import { formatBookingAmount } from '../formatBookingAmount'
import React, { useEffect, useState } from 'react'
import {
  X,
  MapPin,
  Trash2,
  FileText,
  CreditCard,
  Mail,
  Send,
  PhoneCall,
} from 'lucide-react'
import { ActiveCallModal } from '../../../components/telephony/ActiveCallModal'
import { useBookings } from '../../../context/BookingsContext'
import { useToast } from '../../../components/ui/Toast'
import { bookingsService } from '../../../services/bookingsService'
import type { BookingStatus } from '../../../types/booking.types'

export const BookingDetailsDrawer: React.FC = () => {
  const { selectedBooking, setSelectedBooking, updateBookingStatus, recordBookingPayment, retryLeadSync, deleteBooking } = useBookings()
  const { toast } = useToast()
  const [addPaymentAmount, setAddPaymentAmount] = useState('')
  const [isAddingPayment, setIsAddingPayment] = useState(false)

  // Voucher Email state
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false)
  const [voucherEmail, setVoucherEmail] = useState('')
  const [voucherCustomMessage, setVoucherCustomMessage] = useState('')
  const [isSendingVoucher, setIsSendingVoucher] = useState(false)

  // Active Call Dialer State
  const [isCallModalOpen, setIsCallModalOpen] = useState(false)

  const [isSavingPayment, setIsSavingPayment] = useState(false)
  useEffect(() => {
    setAddPaymentAmount('')
    setIsAddingPayment(false)
    if (selectedBooking) {
      setVoucherEmail(selectedBooking.email || '')
      setVoucherCustomMessage(`Here is your travel voucher confirmation for your journey to ${selectedBooking.destination}.`)
    }
  }, [selectedBooking?.id])

  const [syncingLead, setSyncingLead] = useState(false)

  const handleSendVoucher = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedBooking || isSendingVoucher) return
    const targetEmail = voucherEmail.trim()
    if (!targetEmail) {
      toast({ type: 'error', title: 'Customer email is required' })
      return
    }

    setIsSendingVoucher(true)
    try {
      const res = await bookingsService.sendVoucherEmail(selectedBooking.id, {
        email: targetEmail,
        customMessage: voucherCustomMessage.trim() || undefined,
      })
      toast({
        type: 'success',
        title: res.mocked ? 'Voucher simulated (SMTP pending in .env)' : 'Voucher sent successfully',
        description: res.message,
      })
      setIsVoucherModalOpen(false)
    } catch (error) {
      toast({ type: 'error', title: 'Failed to send voucher email', description: (error as Error).message })
    } finally {
      setIsSendingVoucher(false)
    }
  }

  if (!selectedBooking) return null

  const formatCurrency = (amount: number) => formatBookingAmount(amount, selectedBooking.currency)

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-'
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  const balanceDue = Math.max(0, (selectedBooking.totalAmount || 0) - (selectedBooking.amountPaid || 0))
  const percentPaid = Math.min(
    100,
    Math.round(((selectedBooking.amountPaid || 0) / (selectedBooking.totalAmount || 1)) * 100)
  )

  const handleRecordPayment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSavingPayment) return
    const amount = Number(addPaymentAmount)
    if (!Number.isFinite(amount) || amount <= 0 || amount > balanceDue) return

    setIsSavingPayment(true)
    const booking = await recordBookingPayment(selectedBooking.id, amount)
    setIsSavingPayment(false)
    if (booking) {
      setAddPaymentAmount('')
      setIsAddingPayment(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
        onClick={() => setSelectedBooking(null)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <aside role="dialog" aria-modal="true" aria-label="Booking details" className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="p-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/60">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-brand">
                  {selectedBooking.id}
                </span>
                <select
                  value={selectedBooking.status}
                  onChange={(e) =>
                    updateBookingStatus(selectedBooking.id, e.target.value as BookingStatus)
                  }
                  className="text-xs font-bold px-2.5 py-0.5 rounded-full border border-slate-200 bg-white cursor-pointer focus:outline-hidden"
                >
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Ongoing">Ongoing</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              <h3 className="text-lg font-black text-slate-800 tracking-tight mt-1.5">
                {selectedBooking.customerName}
              </h3>
              <p className="text-xs text-slate-400 font-medium flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#ff7675]" />
                {selectedBooking.destination}
              </p>
            </div>

            <button
              type="button"
              aria-label="Close booking details"
              onClick={() => setSelectedBooking(null)}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="p-5 space-y-5 flex-1">
            {selectedBooking.leadConversionPending && ['Confirmed', 'Ongoing', 'Completed'].includes(selectedBooking.status) && <div className="gm-error" role="status">
              Linked lead update pending. <button className="gm-text-button" type="button" disabled={syncingLead} onClick={async () => {
                setSyncingLead(true)
                try { await retryLeadSync(selectedBooking.id) } finally { setSyncingLead(false) }
              }}>{syncingLead ? 'Retrying…' : 'Retry lead update'}</button>
            </div>}
            {/* Quick Contacts */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-canvas border border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">
                    Phone
                  </span>
                  {selectedBooking.phone && (
                    <button
                      type="button"
                      onClick={() => setIsCallModalOpen(true)}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                      title="Call Traveller"
                    >
                      <PhoneCall className="w-3 h-3" /> Dial
                    </button>
                  )}
                </div>
                <span className="text-xs font-bold text-slate-800 mt-1 block truncate">
                  {selectedBooking.phone || 'N/A'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-canvas border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">
                  Email
                </span>
                <span className="text-xs font-bold text-slate-800 mt-1 block truncate">
                  {selectedBooking.email || 'N/A'}
                </span>
              </div>
            </div>

            {/* Travel Voucher Email Dispatch Card */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-emerald-950 block">Booking Voucher</span>
                  <span className="text-[10px] text-emerald-700 font-medium block">Email confirmation & voucher to traveller</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsVoucherModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition shadow-xs cursor-pointer"
              >
                <Send className="w-3 h-3" /> Send
              </button>
            </div>

            {/* Travel Details */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-2.5">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Trip Details
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-slate-400 block">Departure</span>
                  <span className="font-bold text-slate-700">{formatDate(selectedBooking.departure)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Return</span>
                  <span className="font-bold text-slate-700">{formatDate(selectedBooking.returnDate)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Travellers</span>
                  <span className="font-bold text-slate-700">{selectedBooking.travellers} Pax</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Assigned Staff</span>
                  <span className="font-bold text-slate-700">{selectedBooking.assignedTo || 'Unassigned'}</span>
                </div>
              </div>

              {selectedBooking.package && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400 block">Selected Package</span>
                  <span className="text-xs font-bold text-brand">{selectedBooking.package}</span>
                </div>
              )}
            </div>

            {/* Financial & Payment Card */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-brand" /> Financials & Payment
                </h4>
                <button
                  type="button"
                  disabled={balanceDue <= 0 || selectedBooking.status === 'Cancelled' || isSavingPayment}
                  onClick={() => setIsAddingPayment(!isAddingPayment)}
                  className="text-xs font-bold text-brand hover:underline"
                >
                  Record payment
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 font-bold block">TOTAL</span>
                  <span className="text-xs font-black text-slate-800 mt-0.5 block">
                    {formatCurrency(selectedBooking.totalAmount)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                  <span className="text-[10px] text-emerald-600 font-bold block">COLLECTED</span>
                  <span className="text-xs font-black text-emerald-700 mt-0.5 block">
                    {formatCurrency(selectedBooking.amountPaid)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-100">
                  <span className="text-[10px] text-amber-600 font-bold block">PENDING</span>
                  <span className="text-xs font-black text-amber-700 mt-0.5 block">
                    {formatCurrency(balanceDue)}
                  </span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-[#22c55e] rounded-full transition-all duration-300"
                  style={{ width: `${percentPaid}%` }}
                />
              </div>

              {/* Add Payment Form */}
              {isAddingPayment && (
                <form onSubmit={handleRecordPayment} className="pt-2 border-t border-slate-100 flex gap-2">
                  <input
                    type="number"
                    min="0.01"
                    max={balanceDue}
                    step="0.01"
                    required
                    aria-label="Payment amount"
                    placeholder={`Amount (${selectedBooking.currency})`}
                    value={addPaymentAmount}
                    onChange={(e) => setAddPaymentAmount(e.target.value)}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 focus:outline-hidden focus:border-brand"
                  />
                  <button
                    type="submit" disabled={isSavingPayment}
                    className="px-3 py-1.5 rounded-xl bg-brand text-white text-xs font-bold hover:bg-brand-hover transition"
                  >
                    Save
                  </button>
                </form>
              )}
            </div>

            {/* Notes Section */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-400" /> Booking Notes
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed bg-canvas p-3 rounded-xl border border-slate-100">
                {selectedBooking.notes || 'No notes added for this booking yet.'}
              </p>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (confirm(`Delete booking for ${selectedBooking.customerName}?`)) {
                  deleteBooking(selectedBooking.id)
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 p-2 rounded-xl hover:bg-rose-50 transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete booking</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedBooking(null)}
              className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-bold hover:bg-brand-hover transition"
            >
              Close
            </button>
          </div>
        </aside>
      </div>

      {/* Travel Voucher Email Modal */}
      {isVoucherModalOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    Send Travel Voucher
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Destination: {selectedBooking.destination}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsVoucherModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendVoucher} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Traveller:</span>
                  <span className="font-bold text-slate-700">{selectedBooking.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Status:</span>
                  <span className="font-bold text-emerald-600">{selectedBooking.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Departure:</span>
                  <span className="font-semibold text-slate-700">{selectedBooking.departure || 'Not set'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Pax:</span>
                  <span className="font-semibold text-slate-700">{selectedBooking.travellers} Travellers</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Recipient Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="traveller@gmail.com"
                  value={voucherEmail}
                  onChange={(e) => setVoucherEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Custom Message for Traveller
                </label>
                <textarea
                  rows={3}
                  value={voucherCustomMessage}
                  onChange={(e) => setVoucherCustomMessage(e.target.value)}
                  placeholder="Any flight, hotel or check-in instructions..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsVoucherModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingVoucher}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isSendingVoucher ? 'Sending...' : 'Send Voucher Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Active Call Dialer Modal */}
      {isCallModalOpen && (
        <ActiveCallModal
          isOpen={isCallModalOpen}
          leadName={selectedBooking.customerName}
          leadPhone={selectedBooking.phone || ''}
          destination={selectedBooking.destination}
          onClose={() => setIsCallModalOpen(false)}
        />
      )}
    </div>
  )
}
