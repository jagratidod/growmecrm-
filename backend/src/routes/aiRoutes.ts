import { Router } from 'express';
import { authenticate } from '../middleware/authMiddleware';
import {
  generateItineraryHandler,
  generateLeadInsightsHandler,
  suggestReplyHandler,
} from '../controllers/aiController';

const router = Router();

// All AI assistant execution routes require tenant authentication
router.use(authenticate);

router.post('/generate-itinerary', generateItineraryHandler);
router.post('/lead-insights', generateLeadInsightsHandler);
router.post('/suggest-reply', suggestReplyHandler);

export default router;
