import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import {
  expireExpiredPlotLocks,
  schedulePlotLockExpiry,
} from './services/plotLock.service.js';

const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();

  await expireExpiredPlotLocks();
  await schedulePlotLockExpiry();

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
};

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
