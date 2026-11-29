import { Router } from 'express';
import { authenticate } from '../middleware/authMiddleware';
import {
  getInvoices,
  getInvoiceById,
  createInvoice,
  updateInvoice,
  recordPayment,
  deleteInvoice,
  sendInvoiceEmailHandler,
} from '../controllers/invoiceController';

const router = Router();

router.use(authenticate);

router.get('/', getInvoices);
router.get('/:id', getInvoiceById);
router.post('/', createInvoice);
router.put('/:id', updateInvoice);
router.post('/:id/payments', recordPayment);
router.post('/:id/send-email', sendInvoiceEmailHandler);
router.delete('/:id', deleteInvoice);

export default router;
