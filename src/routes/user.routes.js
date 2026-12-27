import { Router } from 'express';
import {
  getPendingUsers,
  approveUser,
  rejectUser,
  getEmployees,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getClients,
  getClient,
  createClient,
  updateClient,
  deleteClient,
} from '../controllers/user.controller.js';
import { protect, requireAdmin } from '../middlewares/auth.js';

const router = Router();

router.use(protect, requireAdmin);

router.get('/pending', getPendingUsers);
router.patch('/:id/approve', approveUser);
router.delete('/:id/reject', rejectUser);


// EMPLOYEE ROUTES
router.get('/employees', getEmployees);
router.get('/employees/:id', getEmployee);
router.post('/employees', createEmployee);
router.put('/employees/:id', updateEmployee);
router.delete('/employees/:id', deleteEmployee);

// CLIENT ROUTES
router.get('/clients', getClients);
router.get('/clients/:id', getClient);
router.post('/clients', createClient);
router.put('/clients/:id', updateClient);
router.delete('/clients/:id', deleteClient);

export default router;
