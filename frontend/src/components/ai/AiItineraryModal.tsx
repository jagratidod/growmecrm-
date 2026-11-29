import React, { useState } from 'react'
import {
  Sparkles,
  X,
  MapPin,
  Calendar,
  Users,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCw,
} from 'lucide-react'
import { aiService, type GeneratedItinerary } from '../../services/aiService'
import { useToast } from '../ui/Toast'

export interface AiItineraryModalProps {
  isOpen: boolean
  initialDestination?: string
  initialDays?: number
  onClose: () => void
  onApply: (itinerary: GeneratedItinerary) => void
}

export const AiItineraryModal: React.FC<AiItineraryModalProps> = ({
  isOpen,
  initialDestination = '',
  initialDays = 4,
  onClose,
  onApply,
}) => {
  const { toast } = useToast()

  const [destination, setDestination] = useState(initialDestination)
  const [daysCount, setDaysCount] = useState<number>(initialDays)
  const [travellers, setTravellers] = useState<number>(2)
  const [budgetStyle, setBudgetStyle] = useState('Moderate')
  const [customNotes, setCustomNotes] = useState('')

  const [isGenerating, setIsGenerating] = useState(false)
  const [generatedResult, setGeneratedResult] = useState<GeneratedItinerary | null>(null)
  const [expandedDay, setExpandedDay] = useState<number | null>(1)

  if (!isOpen) return null

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!destination.trim()) {
      toast({ type: 'error', title: 'Please enter a destination' })
      return
    }

    setIsGenerating(true)
    try {
      const res = await aiService.generateItinerary({
        destination: destination.trim(),
        daysCount: Number(daysCount),
        travellers: Number(travellers),
        budgetStyle,
        customNotes: customNotes.trim() || undefined,
      })

      setGeneratedResult(res)
      setExpandedDay(1)
      toast({
        type: 'success',
        title: 'Itinerary Generated!',
        description: `Created ${res.daysCount}-day plan for ${res.destination}.`,
      })
    } catch (error) {
      toast({
        type: 'error',
        title: 'Generation Failed',
        description: (error as Error).message,
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const handleApplyToForm = () => {
    if (!generatedResult) return
    onApply(generatedResult)
    toast({
      type: 'success',
      title: 'Itinerary Applied',
      description: 'AI plan copied into your form.',
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-2xl w-full shadow-2xl border border-slate-100 my-8 animate-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-purple-50 text-brand flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <span>AI Itinerary Builder</span>
                {generatedResult?.provider && (
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-100 text-brand">
                    {generatedResult.provider}
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-400">
                Generate a tailored day-by-day travel plan powered by AI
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

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
          {/* Prompt Form */}
          <form onSubmit={handleGenerate} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Destination / Tour City *
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="E.g., Kashmir, Bali, Dubai, Goa"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Duration (Days)
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={daysCount}
                    onChange={(e) => setDaysCount(Number(e.target.value))}
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-brand"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Travel Style & Vibe
                </label>
                <select
                  value={budgetStyle}
                  onChange={(e) => setBudgetStyle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-brand cursor-pointer"
                >
                  <option value="Moderate">Moderate / Balanced Sightseeing</option>
                  <option value="Honeymoon & Romantic">Honeymoon & Romantic Special</option>
                  <option value="Family Friendly">Family Vacation with Kids</option>
                  <option value="Adventure & Trekking">Adventure & Outdoor Sports</option>
                  <option value="Luxury 5-Star">Luxury 5-Star Stays & Leisure</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Travellers Count
                </label>
                <div className="relative">
                  <Users className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={travellers}
                    onChange={(e) => setTravellers(Number(e.target.value))}
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-brand"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Special Requests or Must-See Places (Optional)
              </label>
              <input
                type="text"
                placeholder="E.g., Include houseboat night in Dal Lake, veg food preferred"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-brand"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-white text-xs font-bold shadow-md transition cursor-pointer disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Thinking & Drafting Plan...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{generatedResult ? 'Regenerate Itinerary' : 'Generate Itinerary with AI'}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Generated Result Preview */}
          {generatedResult && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-purple-950">{generatedResult.title}</h4>
                    <p className="text-xs text-purple-800 mt-1 leading-relaxed">
                      {generatedResult.summary}
                    </p>
                  </div>
                  <div className="text-right shrink-0 ml-3">
                    <span className="text-[10px] font-bold text-purple-500 uppercase block">Est. Cost</span>
                    <span className="text-sm font-black text-brand">
                      ₹{generatedResult.estimatedCost.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {generatedResult.inclusions?.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-purple-100 flex flex-wrap gap-1.5">
                    {generatedResult.inclusions.map((inc, i) => (
                      <span key={i} className="inline-flex items-center gap-1 text-[10px] font-semibold bg-white text-purple-900 px-2 py-0.5 rounded-md border border-purple-200/80">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {inc}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Day by Day Cards */}
              <div className="space-y-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Day-by-Day Schedule ({generatedResult.days.length} Days)
                </h5>

                {generatedResult.days.map((day) => {
                  const isExpanded = expandedDay === day.dayNumber
                  return (
                    <div
                      key={day.dayNumber}
                      className="border border-slate-200 rounded-2xl overflow-hidden bg-white transition shadow-2xs"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedDay(isExpanded ? null : day.dayNumber)}
                        className="w-full p-3 text-left flex items-center justify-between hover:bg-slate-50 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-lg bg-brand text-white font-black text-[11px] flex items-center justify-center shrink-0">
                            {day.dayNumber}
                          </span>
                          <span className="text-xs font-bold text-slate-800">
                            {day.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {day.hotel && (
                            <span className="text-[10px] text-slate-400 hidden sm:inline">
                              🏨 {day.hotel}
                            </span>
                          )}
                          {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="px-4 pb-3.5 pt-1 text-xs text-slate-600 border-t border-slate-100 space-y-2 bg-slate-50/40">
                          <p className="whitespace-pre-line leading-relaxed">{day.dayPlan}</p>
                          {day.activities && day.activities.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {day.activities.map((act, idx) => (
                                <span key={idx} className="text-[10px] font-semibold bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
                                  🎯 {act}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
          >
            Cancel
          </button>

          {generatedResult && (
            <button
              type="button"
              onClick={handleApplyToForm}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Apply AI Plan to Itinerary</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
