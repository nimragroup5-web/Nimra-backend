import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import propertyRoutes, { plotRoutes } from './property.routes.js';
import meetingRoutes from './meeting.routes.js';
import clientRoutes from './client.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/properties', propertyRoutes);
router.use('/plots', plotRoutes);
router.use('/meetings', meetingRoutes);
router.use('/clients', clientRoutes);

export default router;
