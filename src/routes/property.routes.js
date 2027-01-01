import { Router } from 'express';
import {
  bookPlot,
  createPlot,
  createProperty,
  deletePlot,
  deleteProperty,
  getPlot,
  getProperty,
  listPlots,
  listProperties,
  lockPlot,
  releasePlotLock,
  updatePlot,
  updateProperty,
} from '../controllers/property.controller.js';
import { protect, requireAdminOrEmployee } from '../middlewares/auth.js';

const properties = Router();
properties.use(protect, requireAdminOrEmployee);
properties.get('/', listProperties);
properties.get('/:id', getProperty);
properties.post('/', createProperty);
properties.put('/:id', updateProperty);
properties.delete('/:id', deleteProperty);

const plots = Router();
plots.use(protect, requireAdminOrEmployee);
plots.get('/', listPlots);
plots.post('/:id/book', bookPlot);
plots.post('/:id/lock', lockPlot);
plots.delete('/:id/lock', releasePlotLock);
plots.get('/:id', getPlot);
plots.post('/', createPlot);
plots.put('/:id', updatePlot);
plots.delete('/:id', deletePlot);

export { plots as plotRoutes };
export default properties;
