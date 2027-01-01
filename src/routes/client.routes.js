import { Router } from 'express';
import {
  createClient,
  getClient,
  listClients,
  updateClientLead,
} from '../controllers/client.controller.js';
import { protect, requireAdminOrEmployee } from '../middlewares/auth.js';

const router = Router();

router.use(protect, requireAdminOrEmployee);
router.get('/', listClients);
router.get('/:id', getClient);
router.post('/', createClient);
router.patch('/:id', updateClientLead);

export default router;
