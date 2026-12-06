import { Router } from 'express';
import {
  createBooking,
  getMyBookings,
  getAllBookings,
  cancelBooking,
} from '../controllers/bookingController';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware';

const router = Router();

// User protected routes
router.post('/', authenticateToken, createBooking);
router.get('/my', authenticateToken, getMyBookings);
router.delete('/:id', authenticateToken, cancelBooking);

// Admin-only global report route
router.get('/', authenticateToken, requireAdmin, getAllBookings);

export default router;
