import { Router } from 'express';
import {
  getAllBooths,
  getBoothById,
  createBooth,
  updateBooth,
  deleteBooth,
  saveLayout,
} from '../controllers/boothController';
import { authenticateToken, requireAdmin } from '../middleware/authMiddleware';

const router = Router();

router.get('/', getAllBooths);
router.get('/:id', getBoothById);

// Admin-only endpoints
router.post('/', authenticateToken, requireAdmin, createBooth);
router.put('/save-layout', authenticateToken, requireAdmin, saveLayout);
router.put('/:id', authenticateToken, requireAdmin, updateBooth);
router.delete('/:id', authenticateToken, requireAdmin, deleteBooth);

export default router;
