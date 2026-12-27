import { Plot, Property } from '../models/property.model.js';

const missing = (body, fields) =>
  fields.filter((field) => body[field] === undefined || body[field] === '');

const PROPERTY_REQUIRED = [
  'name',
  'code',
  'rera_id',
  'city',
  'location',
  'latitude',
  'longitude',
  'rate',
  'comm_percent',
];

const PLOT_REQUIRED = [
  'plot_number',
  'area',
  'rate',
  'comm_percent',
  'dimension',
  'road_width',
  'facing',
  'price',
  'property',
];

export const listProperties = async (_req, res, next) => {
  try {
    const properties = await Property.find().sort({ createdAt: -1 });
    res.json({ count: properties.length, properties });
  } catch (err) {
    next(err);
  }
};

export const getProperty = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) return res.status(404).json({ message: 'Property not found' });

    const plots = await Plot.find({ property: property._id }).sort({ plot_number: 1 });
    res.json({ property, plots });
  } catch (err) {
    next(err);
  }
};

export const createProperty = async (req, res, next) => {
  try {
    const absent = missing(req.body, PROPERTY_REQUIRED);
    if (absent.length) {
      return res.status(400).json({ message: `${absent.join(', ')} required` });
    }

    const property = await Property.create(req.body);
    res.status(201).json({ property });
  } catch (err) {
    next(err);
  }
};

export const updateProperty = async (req, res, next) => {
  try {
    const property = await Property.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!property) return res.status(404).json({ message: 'Property not found' });
    res.json({ property });
  } catch (err) {
    next(err);
  }
};

export const deleteProperty = async (req, res, next) => {
  try {
    const property = await Property.findByIdAndDelete(req.params.id);
    if (!property) return res.status(404).json({ message: 'Property not found' });

    await Plot.deleteMany({ property: property._id });
    res.json({ message: 'Property removed' });
  } catch (err) {
    next(err);
  }
};

export const listPlots = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.property) filter.property = req.query.property;
    if (req.query.booking_status) filter.booking_status = req.query.booking_status;

    const plots = await Plot.find(filter).sort({ createdAt: -1 });
    res.json({ count: plots.length, plots });
  } catch (err) {
    next(err);
  }
};

export const getPlot = async (req, res, next) => {
  try {
    const plot = await Plot.findById(req.params.id).populate('property', 'name code city');
    if (!plot) return res.status(404).json({ message: 'Plot not found' });
    res.json({ plot });
  } catch (err) {
    next(err);
  }
};

export const createPlot = async (req, res, next) => {
  try {
    const absent = missing(req.body, PLOT_REQUIRED);
    if (absent.length) {
      return res.status(400).json({ message: `${absent.join(', ')} required` });
    }

    const property = await Property.findById(req.body.property);
    if (!property) return res.status(404).json({ message: 'Property not found' });

    const plot = await Plot.create(req.body);
    res.status(201).json({ plot });
  } catch (err) {
    next(err);
  }
};

export const updatePlot = async (req, res, next) => {
  try {
    if (req.body.property) {
      const property = await Property.findById(req.body.property);
      if (!property) return res.status(404).json({ message: 'Property not found' });
    }

    const plot = await Plot.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!plot) return res.status(404).json({ message: 'Plot not found' });
    res.json({ plot });
  } catch (err) {
    next(err);
  }
};

export const deletePlot = async (req, res, next) => {
  try {
    const plot = await Plot.findByIdAndDelete(req.params.id);
    if (!plot) return res.status(404).json({ message: 'Plot not found' });
    res.json({ message: 'Plot removed' });
  } catch (err) {
    next(err);
  }
};
