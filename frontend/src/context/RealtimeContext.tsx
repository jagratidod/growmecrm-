import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react'
import { useAuth } from './AuthContext'
import { useToast } from '../components/ui/Toast'

export interface RealtimeMessageEventData {
  conversationId: string
  contactName?: string
  contactPhone?: string
  channel?: string
  lastMessage?: string
  lastMessageTime?: string
  unreadCount?: number
  message?: {
    id: string
    sender: 'contact' | 'agent' | 'system'
    content: string
    timestamp: string
    status?: 'sent' | 'delivered' | 'read'
  }
}

export interface RealtimeLeadEventData {
  id?: string
  name: string
  phone?: string
  email?: string
  source?: string
  destination?: string
  status?: string
}

export interface RealtimeContextType {
  isConnected: boolean
  lastEventTime: number | null
}

const RealtimeContext = createContext<RealtimeContextType>({
  isConnected: false,
  lastEventTime: null,
})

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, isAuthenticated } = useAuth()
  const { toast } = useToast()
  const [isConnected, setIsConnected] = useState(false)
  const [lastEventTime, setLastEventTime] = useState<number | null>(null)
  const eventSourceRef = useRef<EventSource | null>(null)
  const reconnectTimeoutRef = useRef<number | null>(null)

  const connect = useCallback(() => {
    if (!token || !isAuthenticated) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
      setIsConnected(false)
      return
    }

    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }

    const streamUrl = `/api/realtime/stream?token=${encodeURIComponent(token)}`
    const es = new EventSource(streamUrl)
    eventSourceRef.current = es

    es.onopen = () => {
      setIsConnected(true)
    }

    es.onmessage = (event) => {
      try {
        if (!event.data || event.data === 'ping') return
        const payload = JSON.parse(event.data)
        setLastEventTime(Date.now())

        if (payload.type === 'connected') {
          return
        }

        if (payload.type === 'message:new') {
          const msgData = payload.data as RealtimeMessageEventData
          // Dispatch window-level event for Inbox components
          window.dispatchEvent(new CustomEvent('crm:message:new', { detail: msgData }))

          // Only notify if message sender is contact or external
          if (msgData?.message?.sender === 'contact') {
            toast({
              type: 'info',
              title: `💬 New message from ${msgData.contactName || msgData.contactPhone || 'Customer'}`,
              description: msgData.message.content.length > 70 
                ? `${msgData.message.content.slice(0, 70)}...` 
                : msgData.message.content,
            })
          }
        } else if (payload.type === 'lead:new') {
          const leadData = payload.data as RealtimeLeadEventData
          window.dispatchEvent(new CustomEvent('crm:lead:new', { detail: leadData }))

          toast({
            type: 'info',
            title: payload.title || '🎯 New Lead Ingested!',
            description: payload.description || `${leadData.name} (${leadData.destination || 'Trip inquiry'}) from ${leadData.source || 'Web'}`,
          })
        } else if (payload.type === 'invoice:paid') {
          window.dispatchEvent(new CustomEvent('crm:invoice:paid', { detail: payload.data }))

          toast({
            type: 'success',
            title: payload.title || '💳 Payment Received',
            description: payload.description || 'An invoice was paid successfully.',
          })
        } else if (payload.type === 'booking:updated') {
          window.dispatchEvent(new CustomEvent('crm:booking:updated', { detail: payload.data }))
        }
      } catch (err) {
        console.error('[Realtime SSE Parse Error]:', err)
      }
    }

    es.onerror = () => {
      setIsConnected(false)
      es.close()
      eventSourceRef.current = null

      // Attempt reconnect after 5 seconds
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current)
      }
      reconnectTimeoutRef.current = window.setTimeout(() => {
        if (token && isAuthenticated) {
          connect()
        }
      }, 5000)
    }
  }, [token, isAuthenticated, toast])

  useEffect(() => {
    connect()

    return () => {
      if (reconnectTimeoutRef.current) {
        window.clearTimeout(reconnectTimeoutRef.current)
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
    }
  }, [connect])

  return (
    <RealtimeContext.Provider value={{ isConnected, lastEventTime }}>
      {children}
    </RealtimeContext.Provider>
  )
}

export const useRealtime = () => useContext(RealtimeContext)
