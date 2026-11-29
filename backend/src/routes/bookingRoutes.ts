import { Router } from 'express';
import {
  getBookings,
  getBookingById,
  createBooking,
  updateBooking,
  recordPayment,
  retryBookingLeadSync,
  updateBookingStatus,
  deleteBooking,
  sendBookingVoucherEmailHandler,
} from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';

const router = Router();

// All routes require authenticated tenant user
router.use(authenticate);

router.get('/', getBookings);
router.post('/', createBooking);
router.get('/:id', getBookingById);
router.put('/:id', updateBooking);
router.patch('/:id/payment', recordPayment);
router.post('/:id/sync-lead', retryBookingLeadSync);
router.patch('/:id/status', updateBookingStatus);
router.post('/:id/send-voucher', sendBookingVoucherEmailHandler);
router.delete('/:id', deleteBooking);

export default router;
