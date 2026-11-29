import React, { useState, useEffect, useCallback } from 'react'
import { LeadsSidebar } from '../leads/components/LeadsSidebar'
import { useSettings } from '../../context/SettingsContext'
import { useToast } from '../../components/ui/Toast'
import { invoicesService, type InvoiceItem } from '../../services/invoicesService'
import { bookingsService } from '../../services/bookingsService'
import type { Booking } from '../../types/booking.types'
import {
  FileText,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Printer,
  Menu,
  X,
  Trash2,
  Mail,
  Send,
} from 'lucide-react'

interface InvoicesPageProps {
  onNavigateMenu?: (menu: string) => void
}

type InvoiceRecord = InvoiceItem

export const InvoicesPage: React.FC<InvoicesPageProps> = ({ onNavigateMenu }) => {
  const { invoiceDetail: invoice, organization: org } = useSettings()
  const { toast } = useToast()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'partial' | 'unpaid'>('all')

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([])

  // Fetch invoices from API
  const fetchInvoices = useCallback(async () => {
    try {
      const res = await invoicesService.getInvoices()
      setInvoices(res.invoices)
    } catch (error) {
      toast({ type: 'error', title: 'Could not load invoices', description: (error as Error).message })
    }
  }, [toast])

  useEffect(() => {
    fetchInvoices()
  }, [fetchInvoices])

  // Modal state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false)
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceRecord | null>(null)

  // Form state
  const [custName, setCustName] = useState('')
  const [custPhone, setCustPhone] = useState('')
  const [custEmail, setCustEmail] = useState('')
  const [tripName, setTripName] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [linkedBookingId, setLinkedBookingId] = useState('')
  const [availableBookings, setAvailableBookings] = useState<Booking[]>([])

  // Email Modal State
  const [emailModalInvoice, setEmailModalInvoice] = useState<InvoiceRecord | null>(null)
  const [emailAddress, setEmailAddress] = useState('')
  const [emailCustomNote, setEmailCustomNote] = useState('')
  const [isSendingEmail, setIsSendingEmail] = useState(false)

  const openEmailModal = (inv: InvoiceRecord) => {
    setEmailModalInvoice(inv)
    setEmailAddress(inv.customerEmail || '')
    setEmailCustomNote(`Please find attached tax invoice ${inv.invoiceNumber} for your trip to ${inv.destination}.`)
  }

  const handleSendInvoiceEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!emailModalInvoice || isSendingEmail) return
    const targetEmail = emailAddress.trim()
    if (!targetEmail) {
      toast({ type: 'error', title: 'Customer email is required' })
      return
    }

    setIsSendingEmail(true)
    try {
      const res = await invoicesService.sendInvoiceEmail(emailModalInvoice.id, {
        email: targetEmail,
        customMessage: emailCustomNote.trim() || undefined,
      })
      toast({
        type: 'success',
        title: res.mocked ? 'Email simulated (SMTP pending in .env)' : 'Invoice emailed successfully',
        description: res.message,
      })
      // Update local invoice state if email was added
      setInvoices((prev) =>
        prev.map((item) =>
          item.id === emailModalInvoice.id ? { ...item, customerEmail: targetEmail } : item
        )
      )
      setEmailModalInvoice(null)
    } catch (error) {
      toast({ type: 'error', title: 'Failed to send invoice email', description: (error as Error).message })
    } finally {
      setIsSendingEmail(false)
    }
  }

  useEffect(() => {
    if (isNewModalOpen) {
      bookingsService.getBookings().then((res) => setAvailableBookings(res.bookings || [])).catch(() => {})
    }
  }, [isNewModalOpen])

  const handleBookingSelect = (bookingId: string) => {
    setLinkedBookingId(bookingId)
    if (!bookingId) return
    const b = availableBookings.find((item) => item.id === bookingId)
    if (b) {
      if (b.customerName) setCustName(b.customerName)
      if (b.phone) setCustPhone(b.phone)
      if (b.email) setCustEmail(b.email)
      if (b.destination) setTripName(b.destination)
      const balance = Math.max(0, (b.totalAmount || 0) - (b.amountPaid || 0))
      setAmount(String(balance || b.totalAmount || ''))
    }
  }

  const [isSaving, setIsSaving] = useState(false)

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return
    setIsSaving(true)
    try {
      const { invoice } = await invoicesService.createInvoice({
        customerName: custName.trim(),
        customerPhone: custPhone.trim(),
        customerEmail: custEmail.trim() || undefined,
        destination: tripName.trim(),
        linkedBookingId: linkedBookingId || undefined,
        dueDate: dueDate || undefined,
        totalAmount: Number(amount),
      })
      setInvoices((prev) => [invoice, ...prev])
      setIsNewModalOpen(false)
      setCustName('')
      setCustPhone('')
      setCustEmail('')
      setTripName('')
      setAmount('')
      setDueDate('')
      setLinkedBookingId('')
      toast({ type: 'success', title: 'Invoice created & synced with booking' })
    } catch (error) {
      toast({ type: 'error', title: 'Could not create invoice', description: (error as Error).message })
    } finally {
      setIsSaving(false)
    }
  }

  const handleMarkPaid = async (id: string) => {
    try {
      const { invoice } = await invoicesService.recordPayment(id, { markFull: true })
      setInvoices((prev) => prev.map((item) => item.id === id ? invoice : item))
      setPreviewInvoice((current) => current?.id === id ? invoice : current)
      toast({ type: 'success', title: 'Payment recorded' })
    } catch (error) {
      toast({ type: 'error', title: 'Could not record payment', description: (error as Error).message })
    }
  }

  const handleDeleteInvoice = async (id: string, number: string) => {
    if (!window.confirm(`Delete invoice ${number}?`)) return
    try {
      await invoicesService.deleteInvoice(id)
      setInvoices((prev) => prev.filter((invoice) => invoice.id !== id))
      setPreviewInvoice((current) => current?.id === id ? null : current)
      toast({ type: 'success', title: 'Invoice deleted' })
    } catch (error) {
      toast({ type: 'error', title: 'Could not delete invoice', description: (error as Error).message })
    }
  }

  const filteredInvoices = invoices.filter((inv) => {
    const matchesSearch =
      inv.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.destination.toLowerCase().includes(searchQuery.toLowerCase())

    if (!matchesSearch) return false
    if (statusFilter === 'all') return true
    return inv.status === statusFilter
  })

  const totalBilled = invoices.reduce((acc, curr) => acc + curr.totalAmount, 0)
  const totalCollected = invoices.reduce((acc, curr) => acc + curr.paidAmount, 0)
  const totalPending = totalBilled - totalCollected

  return (
    <div className="min-h-screen bg-canvas flex text-slate-800 font-sans">
      <LeadsSidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
        currentPath="Invoices"
        onSelectMenu={onNavigateMenu}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-7xl w-full mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsMobileSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">
                  Invoices
                </h1>
                <p className="text-xs text-slate-400 font-medium">
                  Client tax invoices, payment receipts, and GST compliance records.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsNewModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs shadow-md hover:bg-brand-hover transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New invoice</span>
            </button>
          </div>

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-500">Total Billed</span>
                <div className="w-7 h-7 rounded-lg bg-purple-50 text-brand flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-slate-800">
                ₹{totalBilled.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-emerald-600">Collected</span>
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-emerald-600">
                ₹{totalCollected.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-amber-600">Pending Balance</span>
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-black text-amber-600">
                ₹{totalPending.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white rounded-2xl p-3 sm:p-4 border border-slate-100 shadow-xs mb-5 flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search invoice # or traveller..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-brand transition"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              {(['all', 'paid', 'partial', 'unpaid'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-brand text-white shadow-xs'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Invoices Table Card */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Traveller</th>
                    <th className="py-3 px-4">Package</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400 font-medium">
                        No invoices found. Click "+ New invoice" to generate one.
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3.5 px-4 font-bold text-brand">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-800">{inv.customerName}</p>
                          <p className="text-[11px] text-slate-400">{inv.customerPhone}</p>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">
                          {inv.destination}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">{inv.dueDate}</td>
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-800">
                            ₹{inv.totalAmount.toLocaleString('en-IN')}
                          </p>
                          {inv.status === 'partial' && (
                            <p className="text-[10px] text-emerald-600">
                              Paid ₹{inv.paidAmount.toLocaleString('en-IN')}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              inv.status === 'paid'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : inv.status === 'partial'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openEmailModal(inv)}
                              className="p-1.5 rounded-lg text-slate-600 hover:text-brand hover:bg-purple-50 transition cursor-pointer"
                              title="Email Invoice to Customer"
                            >
                              <Mail className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setPreviewInvoice(inv)}
                              className="p-1.5 rounded-lg text-slate-600 hover:text-brand hover:bg-purple-50 transition cursor-pointer"
                              title="View & Print Invoice"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            {inv.status !== 'paid' && (
                              <button
                                onClick={() => handleMarkPaid(inv.id)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition cursor-pointer"
                              >
                                Mark Paid
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteInvoice(inv.id, inv.invoiceNumber)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                              title="Delete Invoice"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      </div>

      {/* New Invoice Modal */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-800">Generate Tax Invoice</h2>
              <button
                onClick={() => setIsNewModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="space-y-4">
              {availableBookings.length > 0 && (
                <div className="p-3 bg-purple-50/70 rounded-2xl border border-purple-100">
                  <label className="block text-[11px] font-bold text-purple-900 mb-1">
                    Link to Existing Booking (Optional)
                  </label>
                  <select
                    value={linkedBookingId}
                    onChange={(e) => handleBookingSelect(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-purple-200 bg-white text-slate-800 focus:outline-none focus:border-brand"
                  >
                    <option value="">-- No linked booking (Stand-alone Invoice) --</option>
                    {availableBookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.customerName} · {b.destination} (Due: ₹{Math.max(0, b.totalAmount - b.amountPaid).toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-purple-600 mt-1">
                    Selecting a booking autofills customer details and syncs payments.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Customer / Traveller Name *
                </label>
                <input
                  type="text"
                  required

                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Customer Email (For sending invoice PDF/email)
                </label>
                <input
                  type="email"
                  placeholder="customer@example.com"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Package / Destination *
                </label>
                <input
                  type="text"
                  required

                  value={tripName}
                  onChange={(e) => setTripName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Total Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Payment Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl shadow-md transition cursor-pointer"
                >
                  Generate invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tax Invoice Print / Preview Modal */}
      {previewInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-slate-100 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
              <span className="text-xs font-bold text-purple-700 uppercase tracking-widest">
                TAX INVOICE
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const target = previewInvoice
                    setPreviewInvoice(null)
                    openEmailModal(target)
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 text-brand text-xs font-semibold hover:bg-purple-100 transition cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email to Customer
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  onClick={() => setPreviewInvoice(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Invoice Printable View */}
            <div className="space-y-6">
              {/* Header */}
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-xl font-black text-slate-800">{org.agencyName}</h3>
                  <p className="text-xs text-slate-500">Travel & Holiday Specialists</p>
                  <p className="text-xs text-slate-500">State: {invoice.state} (Code: {invoice.stateCode})</p>
                  <p className="text-xs text-slate-500">GSTIN: {invoice.gstin || '27AAAAA0000A1Z5'}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black text-brand">{previewInvoice.invoiceNumber}</p>
                  <p className="text-xs text-slate-500">Date: {previewInvoice.issueDate}</p>
                  <p className="text-xs text-slate-500">Due: {previewInvoice.dueDate}</p>
                </div>
              </div>

              {/* Billed To */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Billed To
                </p>
                <p className="text-sm font-bold text-slate-800">{previewInvoice.customerName}</p>
                <p className="text-xs text-slate-600">{previewInvoice.customerPhone}</p>
              </div>

              {/* Items Table */}
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                    <th className="py-2">Description</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  <tr>
                    <td className="py-3 font-semibold text-slate-800">
                      {previewInvoice.destination}
                      <p className="text-[11px] font-normal text-slate-400">
                        SAC Code: {invoice.hsnSacCode || '998552'} (Tour Operator Services)
                      </p>
                    </td>
                    <td className="py-3 text-right font-bold text-slate-800">
                      ₹{previewInvoice.totalAmount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  <tr className="font-bold">
                    <td className="py-2 text-right text-slate-600">Total:</td>
                    <td className="py-2 text-right text-brand text-sm">
                      ₹{previewInvoice.totalAmount.toLocaleString('en-IN')}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Bank & Signature Details from Invoice Settings */}
              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
                <div>
                  <p className="font-bold text-slate-700 mb-1">Bank Payment Details:</p>
                  <p>Bank: {invoice.bankName}</p>
                  <p>A/C: {invoice.bankAccountNumber}</p>
                  <p>IFSC: {invoice.ifscCode}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-700 mb-6">For {org.agencyName}:</p>
                  <p className="font-bold text-slate-800">{invoice.signatoryTitle || 'Authorized Signatory'}</p>
                </div>
              </div>

              {/* Terms */}
              <div className="pt-4 border-t border-slate-100">
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  {invoice.termsAndConditions ||
                    'We declare that there is no tax payable under reverse charge mechanism.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Send Invoice Email Modal */}
      {emailModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-brand flex items-center justify-center">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-800">
                    Email Invoice {emailModalInvoice.invoiceNumber}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Send branded tax invoice directly to the customer
                  </p>
                </div>
              </div>
              <button
                onClick={() => setEmailModalInvoice(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendInvoiceEmail} className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Customer:</span>
                  <span className="font-bold text-slate-700">{emailModalInvoice.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Trip / Tour:</span>
                  <span className="font-semibold text-slate-700 truncate max-w-[200px]">{emailModalInvoice.destination}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Billed:</span>
                  <span className="font-bold text-brand">₹{emailModalInvoice.totalAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Recipient Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="client@gmail.com"
                  value={emailAddress}
                  onChange={(e) => setEmailAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Custom Note / Message for Customer
                </label>
                <textarea
                  rows={3}
                  value={emailCustomNote}
                  onChange={(e) => setEmailCustomNote(e.target.value)}
                  placeholder="Add any specific message or bank instruction here..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEmailModalInvoice(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingEmail}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand hover:bg-brand-hover rounded-xl shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  {isSendingEmail ? 'Sending...' : 'Send Invoice Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
