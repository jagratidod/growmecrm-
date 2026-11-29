import React, { useState, useEffect, useRef } from 'react'
import {
  PhoneCall,
  PhoneOff,
  Clock,
  User,
  X,
  CheckCircle2,
  RotateCw,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../ui/Toast'
import { callLogsService } from '../../services/callLogsService'
import type { CallOutcome } from '../../types/callLog.types'

export interface ActiveCallModalProps {
  isOpen: boolean
  leadId?: string
  leadName: string
  leadPhone: string
  destination?: string
  onClose: () => void
  onCallLogged?: () => void
  autoDial?: boolean
}

const OUTCOMES: Array<{ label: string; value: CallOutcome; color: string }> = [
  { label: 'Connected', value: 'Connected', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { label: 'Busy', value: 'Busy', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  { label: 'No answer', value: 'No answer', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { label: 'Voicemail', value: 'Voicemail', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { label: 'Wrong number', value: 'Wrong number', color: 'bg-slate-100 text-slate-700 border-slate-200' },
]

export const ActiveCallModal: React.FC<ActiveCallModalProps> = ({
  isOpen,
  leadId,
  leadName,
  leadPhone,
  destination,
  onClose,
  onCallLogged,
  autoDial = true,
}) => {
  const { user } = useAuth()
  const { toast } = useToast()

  const [callActive, setCallActive] = useState(true)
  const [secondsElapsed, setSecondsElapsed] = useState(0)
  const [outcome, setOutcome] = useState<CallOutcome>('Connected')
  const [notes, setNotes] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const timerRef = useRef<any>(null)

  const sanitizedPhone = leadPhone.replace(/[^0-9+]/g, '')

  // Reset and trigger dialer when modal opens
  useEffect(() => {
    if (isOpen) {
      setCallActive(true)
      setSecondsElapsed(0)
      setOutcome('Connected')
      setNotes('')

      if (autoDial && sanitizedPhone) {
        window.location.href = `tel:${sanitizedPhone}`
      }

      timerRef.current = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1)
      }, 1000)
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [isOpen, autoDial, sanitizedPhone])

  // Stop timer when call is ended
  const handleEndCall = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    setCallActive(false)
    if (secondsElapsed <= 4) {
      setOutcome('No answer')
    } else {
      setOutcome('Connected')
    }
  }

  // Re-dial customer
  const handleRedial = () => {
    if (sanitizedPhone) {
      window.location.href = `tel:${sanitizedPhone}`
    }
    setCallActive(true)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setSecondsElapsed((prev) => prev + 1)
    }, 1000)
  }

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60)
    const secs = totalSeconds % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  const handleSaveCall = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return

    setIsSaving(true)
    try {
      await callLogsService.logCall({
        leadId: leadId || undefined,
        leadName: leadName.trim(),
        leadPhone: leadPhone.trim(),
        userName: user?.name || 'Agent',
        outcome,
        notes: notes.trim() || undefined,
        durationSeconds: secondsElapsed,
      })

      toast({
        type: 'success',
        title: 'Call logged successfully',
        description: `Logged ${formatTimer(secondsElapsed)} call with ${leadName} (${outcome}).`,
      })

      if (onCallLogged) onCallLogged()
      onClose()
    } catch (error) {
      toast({
        type: 'error',
        title: 'Failed to save call log',
        description: (error as Error).message,
      })
    } finally {
      setIsSaving(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-100 my-8 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${callActive ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
              <PhoneCall className={`w-4 h-4 ${callActive ? 'animate-pulse' : ''}`} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                {callActive ? 'Active Call In Progress' : 'Call Completed'}
              </h3>
              <p className="text-[11px] text-slate-400">
                GrowMe CRM Click-to-Call Dialer
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lead & Call Status Banner */}
        <div className="my-5 p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center relative overflow-hidden">
          <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
            <User className="w-3.5 h-3.5" />
            <span>{leadName}</span>
          </div>
          <div className="text-lg font-black text-slate-800 font-mono tracking-wide">
            {leadPhone}
          </div>
          {destination && (
            <div className="text-xs text-brand font-semibold mt-0.5">
              Tour: {destination}
            </div>
          )}

          {/* Running Stopwatch Timer */}
          <div className="mt-4 flex items-center justify-center gap-2">
            <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full font-mono text-base font-black shadow-xs ${callActive ? 'bg-emerald-100/90 text-emerald-800 border border-emerald-200' : 'bg-slate-200 text-slate-700'}`}>
              <Clock className="w-4 h-4" />
              <span>{formatTimer(secondsElapsed)}</span>
            </div>
          </div>

          {/* Call Controls Button */}
          <div className="mt-4 flex items-center justify-center gap-2">
            {callActive ? (
              <button
                type="button"
                onClick={handleEndCall}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>End Call</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRedial}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                <span>Redial Customer</span>
              </button>
            )}
          </div>
        </div>

        {/* Call Log Form */}
        <form onSubmit={handleSaveCall} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Call Outcome *
            </label>
            <div className="flex flex-wrap gap-1.5">
              {OUTCOMES.map((item) => (
                <button
                  type="button"
                  key={item.value}
                  onClick={() => setOutcome(item.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    outcome === item.value
                      ? `${item.color} ring-2 ring-brand/20 shadow-xs`
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Call Discussion / Summary Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="E.g., Customer requested 4N Goa quote for Dec 25. Budget around ₹40k. Follow up tomorrow afternoon."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-brand"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            >
              Discard
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-brand hover:bg-brand-hover rounded-xl shadow-md transition cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSaving ? 'Saving...' : 'Save to Call Log'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
