import { Router } from 'express';
import {
  createMeeting,
  deleteMeeting,
  getMeeting,
  listMeetings,
  updateMeeting,
  updateMeetingStatus,
} from '../controllers/meeting.controller.js';
import { protect, requireAdminOrEmployee } from '../middlewares/auth.js';

const router = Router();

router.use(protect, requireAdminOrEmployee);

router.get('/', listMeetings);
router.get('/:id', getMeeting);
router.post('/', createMeeting);
router.put('/:id', updateMeeting);
router.patch('/:id/status', updateMeetingStatus);
router.delete('/:id', deleteMeeting);

export default router;
