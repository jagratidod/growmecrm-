import React, { useState, useEffect } from 'react'
import {
  Sparkles,
  X,
  CheckCircle2,
  Copy,
  TrendingUp,
  Target,
  Lightbulb,
  RotateCw,
} from 'lucide-react'
import { aiService, type LeadInsights } from '../../services/aiService'
import { useToast } from '../ui/Toast'

export interface AiLeadInsightsModalProps {
  isOpen: boolean
  leadName: string
  destination?: string
  budget?: number
  travellers?: number
  stage?: string
  notes?: string
  onClose: () => void
}

export const AiLeadInsightsModal: React.FC<AiLeadInsightsModalProps> = ({
  isOpen,
  leadName,
  destination = '',
  budget,
  travellers = 2,
  stage = 'New',
  notes = '',
  onClose,
}) => {
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [insights, setInsights] = useState<LeadInsights | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setLoading(true)
      aiService
        .getLeadInsights({
          leadName,
          destination,
          budget,
          travellers,
          stage,
          notes,
        })
        .then((res) => {
          setInsights(res)
        })
        .catch((err) => {
          toast({ type: 'error', title: 'Could not generate insights', description: err.message })
        })
        .finally(() => {
          setLoading(false)
        })
    }
  }, [isOpen, leadName, destination, budget, travellers, stage, notes, toast])

  if (!isOpen) return null

  const handleCopyPitch = () => {
    if (!insights?.salesPitch) return
    navigator.clipboard.writeText(insights.salesPitch)
    setCopied(true)
    toast({ type: 'success', title: 'Pitch copied to clipboard!' })
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-slate-100 my-8 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-purple-50 text-brand flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <span>AI Lead Intelligence</span>
                {insights?.provider && (
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-brand">
                    {insights.provider}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-400">
                Conversion probability & automated sales strategy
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

        {loading ? (
          <div className="py-12 text-center space-y-3">
            <RotateCw className="w-8 h-8 text-brand animate-spin mx-auto" />
            <p className="text-xs font-semibold text-slate-600">
              Analyzing lead profile, travel budget & intent...
            </p>
          </div>
        ) : insights ? (
          <div className="py-4 space-y-4">
            {/* Lead Score Gauge Card */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Lead Score
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-2xl font-black text-slate-800">{insights.score}</span>
                  <span className="text-xs text-slate-400 font-bold">/100</span>
                </div>
              </div>

              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                    insights.temperature === 'Hot'
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : insights.temperature === 'Warm'
                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-blue-50 text-blue-700 border border-blue-200'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{insights.temperature} Lead</span>
                </span>
              </div>
            </div>

            {/* Summary */}
            <p className="text-xs text-slate-600 leading-relaxed bg-canvas p-3 rounded-xl border border-slate-100">
              {insights.summary}
            </p>

            {/* Key Observations */}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2 flex items-center gap-1">
                <Target className="w-3.5 h-3.5 text-brand" /> Strategic Observations
              </span>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {insights.keyObservations.map((obs, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{obs}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Tailored Sales Pitch */}
            <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-brand flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-brand" /> Recommended Pitch
                </span>
                <button
                  type="button"
                  onClick={handleCopyPitch}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:text-brand-hover cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-xs text-purple-950 leading-relaxed italic">
                "{insights.salesPitch}"
              </p>
            </div>

            {/* Recommended Next Action */}
            <div className="text-xs text-slate-600 bg-emerald-50/80 p-3 rounded-xl border border-emerald-100">
              <strong className="text-emerald-900 block mb-0.5">Recommended Next Action:</strong>
              <span className="text-emerald-800">{insights.recommendedAction}</span>
            </div>
          </div>
        ) : null}

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-white bg-brand hover:bg-brand-hover rounded-xl shadow-xs transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
