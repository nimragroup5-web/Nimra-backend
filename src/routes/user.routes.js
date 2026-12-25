import { Router } from 'express';
import {
  getPendingUsers,
  approveUser,
  rejectUser,
} from '../controllers/user.controller.js';
import { protect, requireAdmin } from '../middlewares/auth.js';

const router = Router();

router.use(protect, requireAdmin);

router.get('/pending', getPendingUsers);
router.patch('/:id/approve', approveUser);
router.delete('/:id/reject', rejectUser);

export default router;
