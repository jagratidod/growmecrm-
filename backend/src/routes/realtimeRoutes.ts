import { Router } from 'express';
import { handleRealtimeStream } from '../utils/realtimeEvents';

const router = Router();

// Endpoint for frontend EventSource connection
router.get('/stream', handleRealtimeStream);

export default router;
