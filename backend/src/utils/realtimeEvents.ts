import { Response, Request } from 'express';
import { Types } from 'mongoose';
import jwt from 'jsonwebtoken';
import { AuthUserPayload } from '../types';

// Map of organizationId -> Set of active SSE connection Responses
const activeConnections = new Map<string, Set<Response>>();

export interface RealtimeEventPayload {
  type: 'message:new' | 'lead:new' | 'booking:updated' | 'invoice:paid' | 'notification';
  data: any;
  title?: string;
  description?: string;
}

/**
 * Handles incoming SSE connections from authenticated frontend clients
 * Route: GET /api/realtime/stream
 */
export const handleRealtimeStream = (req: Request, res: Response): void => {
  // Support token from Authorization header or URL query parameter (?token=...)
  let token = '';
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (typeof req.query.token === 'string') {
    token = req.query.token;
  }

  if (!token) {
    res.status(401).json({ error: 'Authentication token required for realtime stream' });
    return;
  }

  let orgId = '';
  try {
    const secret = process.env.JWT_SECRET!;
    const decoded = jwt.verify(token, secret) as AuthUserPayload;
    if (!decoded.organizationId) {
      res.status(401).json({ error: 'Tenant context missing in token' });
      return;
    }
    orgId = decoded.organizationId.toString();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  // Set SSE Headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no', // Disables proxy buffering on Nginx/Cloudflare
  });

  // Send initial handshake
  res.write(`data: ${JSON.stringify({ type: 'connected', organizationId: orgId, timestamp: Date.now() })}\n\n`);

  // Register client in organization bucket
  if (!activeConnections.has(orgId)) {
    activeConnections.set(orgId, new Set<Response>());
  }
  const orgClients = activeConnections.get(orgId)!;
  orgClients.add(res);

  // Send periodic ping to keep connection alive through load balancers
  const keepAliveTimer = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAliveTimer);
    }
  }, 25000);

  // Clean up on disconnect
  req.on('close', () => {
    clearInterval(keepAliveTimer);
    orgClients.delete(res);
    if (orgClients.size === 0) {
      activeConnections.delete(orgId);
    }
  });
};

/**
 * Broadcasts an event to all connected agents belonging to the specified organization
 */
export const broadcastRealtimeEvent = (
  organizationId: Types.ObjectId | string,
  event: RealtimeEventPayload
): void => {
  if (!organizationId) return;
  const orgKey = organizationId.toString();
  const orgClients = activeConnections.get(orgKey);
  if (!orgClients || orgClients.size === 0) return;

  const rawMessage = `data: ${JSON.stringify({ ...event, timestamp: Date.now() })}\n\n`;

  for (const client of orgClients) {
    try {
      client.write(rawMessage);
    } catch (err) {
      orgClients.delete(client);
    }
  }
};
