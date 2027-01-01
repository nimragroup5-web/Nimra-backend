import mongoose from 'mongoose';
import { Client } from '../models/client.model.js';
import { Plot, Property } from '../models/property.model.js';
import {
  escapeRegex,
  getListOptions,
  getPaginationMetadata,
} from '../utils/listQuery.js';
import {
  PLOT_LOCK_DURATION_MS,
  schedulePlotLockExpiry,
} from '../services/plotLock.service.js';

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

const plotResponse = (plot) => {
  const data = plot.toObject();
  delete data.locked_by;
  return data;
};

export const listProperties = async (req, res, next) => {
  try {
    const options = getListOptions(req.query);
    if (options.error) return res.status(400).json({ message: options.error });

    const filter = {};
    if (options.search) {
      const search = new RegExp(escapeRegex(options.search), 'i');
      filter.$or = ['name', 'code', 'rera_id', 'city', 'location', 'description', 'amenities']
        .map((field) => ({ [field]: search }));
    }

    const [properties, count] = await Promise.all([
      Property.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(options.skip)
        .limit(options.limit),
      Property.countDocuments(filter),
    ]);

    res.json({
      count,
      properties,
      pagination: getPaginationMetadata(options.page, options.limit, count),
    });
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
    await schedulePlotLockExpiry();
    res.json({ message: 'Property removed' });
  } catch (err) {
    next(err);
  }
};

export const listPlots = async (req, res, next) => {
  try {
    const options = getListOptions(req.query);
    if (options.error) return res.status(400).json({ message: options.error });

    const filter = {};
    const propertyId = req.query.property;
    if (propertyId !== undefined) {
      if (
        typeof propertyId !== 'string' ||
        !mongoose.isObjectIdOrHexString(propertyId)
      ) {
        return res.status(400).json({ message: 'property must be a valid property id' });
      }
      filter.property = propertyId;
    }
    if (req.query.booking_status) filter.booking_status = req.query.booking_status;
    if (options.search) {
      const search = new RegExp(escapeRegex(options.search), 'i');
      filter.$or = ['plot_number', 'dimension', 'facing', 'booking_status']
        .map((field) => ({ [field]: search }));
    }

    const plotSummaryQuery = propertyId
      ? Plot.aggregate([
          { $match: { property: new mongoose.Types.ObjectId(propertyId) } },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              available: {
                $sum: { $cond: [{ $eq: ['$booking_status', 'available'] }, 1, 0] },
              },
              booked: {
                $sum: { $cond: [{ $eq: ['$booking_status', 'booked'] }, 1, 0] },
              },
              locked: {
                $sum: { $cond: [{ $eq: ['$booking_status', 'locked'] }, 1, 0] },
              },
              sold: {
                $sum: { $cond: [{ $eq: ['$booking_status', 'sold'] }, 1, 0] },
              },
            },
          },
          { $project: { _id: 0 } },
        ]).then(
          ([summary]) =>
            summary ?? { total: 0, available: 0, locked: 0, booked: 0, sold: 0 }
        )
      : Promise.resolve(undefined);

    const [plots, count, plotSummary] = await Promise.all([
      Plot.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(options.skip)
        .limit(options.limit),
      Plot.countDocuments(filter),
      plotSummaryQuery,
    ]);

    const response = {
      count,
      plots,
      pagination: getPaginationMetadata(options.page, options.limit, count),
    };
    if (plotSummary) response.plotSummary = plotSummary;

    res.json(response);
  } catch (err) {
    next(err);
  }
};

export const getPlot = async (req, res, next) => {
  try {
    const plot = await Plot.findById(req.params.id)
      .populate('property', 'name code city')
      .populate('booking.client', 'customer_name phone_number email');
    if (!plot) return res.status(404).json({ message: 'Plot not found' });
    res.json({ plot });
  } catch (err) {
    next(err);
  }
};

export const bookPlot = async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ message: 'Invalid plot id' });
    }

    const {
      client: clientId,
      buyer_full_name,
      buyer_phone,
      buyer_email,
      billing_address,
      discount,
      advance_paid,
      next_due_date,
      payment_mode,
      receipt_reference,
    } = req.body;

    let client = null;
    if (clientId !== undefined && clientId !== null && clientId !== '') {
      if (!mongoose.isObjectIdOrHexString(clientId)) {
        return res.status(400).json({ message: 'client must be a valid client id' });
      }
      client = await Client.findById(clientId);
      if (!client) return res.status(404).json({ message: 'Client not found' });
    }

    const buyerName = buyer_full_name ?? client?.customer_name;
    const buyerPhone = buyer_phone ?? client?.phone_number;
    const buyerEmail = buyer_email ?? client?.email ?? '';
    if (!buyerName || !buyerPhone) {
      return res.status(400).json({
        message: 'buyer_full_name and buyer_phone are required unless provided by client',
      });
    }
    if (!['cash', 'bank_transfer', 'cheque', 'upi', 'other'].includes(payment_mode)) {
      return res.status(400).json({
        message: 'payment_mode must be cash, bank_transfer, cheque, upi, or other',
      });
    }
    for (const [field, value] of Object.entries({ discount, advance_paid })) {
      if (
        value !== undefined &&
        (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
      ) {
        return res.status(400).json({ message: `${field} must be a non-negative number` });
      }
    }
    if (
      next_due_date !== undefined &&
      next_due_date !== null &&
      Number.isNaN(new Date(next_due_date).getTime())
    ) {
      return res.status(400).json({ message: 'next_due_date must be a valid date' });
    }

    const now = new Date();
    const plot = await Plot.findOneAndUpdate(
      {
        _id: req.params.id,
        $or: [
          { booking_status: 'available' },
          { booking_status: 'locked', lock_expires_at: { $lte: now } },
          {
            booking_status: 'locked',
            locked_by: req.user._id,
            lock_expires_at: { $gt: now },
          },
        ],
      },
      {
        $set: {
          booking_status: 'booked',
          booking: {
            client: client?._id ?? null,
            buyer_full_name: buyerName,
            buyer_phone: buyerPhone,
            buyer_email: buyerEmail,
            billing_address,
            discount: discount ?? 0,
            advance_paid: advance_paid ?? 0,
            next_due_date: next_due_date ?? null,
            payment_mode,
            receipt_reference,
            booked_at: now,
            booked_by: req.user._id,
          },
        },
        $unset: { locked_by: 1, locked_at: 1, lock_expires_at: 1 },
      },
      { returnDocument: 'after', runValidators: true }
    )
      .populate('property', 'name code city')
      .populate('booking.client', 'customer_name phone_number email');

    if (plot) {
      await schedulePlotLockExpiry();
      return res.json({ message: 'Plot booked', plot });
    }

    const currentPlot = await Plot.findById(req.params.id);
    if (!currentPlot) return res.status(404).json({ message: 'Plot not found' });
    return res.status(409).json({
      message: `Plot cannot be booked while ${currentPlot.booking_status}`,
      booking_status: currentPlot.booking_status,
    });
  } catch (err) {
    next(err);
  }
};

export const createPlot = async (req, res, next) => {
  try {
    if (req.body.booking !== undefined) {
      return res.status(400).json({ message: 'Use the plot booking endpoint to add booking details' });
    }

    const absent = missing(req.body, PLOT_REQUIRED);
    if (absent.length) {
      return res.status(400).json({ message: `${absent.join(', ')} required` });
    }
    if (
      req.body.booking_status === 'locked' ||
      ['locked_by', 'locked_at', 'lock_expires_at'].some(
        (field) => req.body[field] !== undefined
      )
    ) {
      return res.status(400).json({ message: 'Use the plot lock endpoint to lock a plot' });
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
    const updates = { ...req.body };
    if (updates.booking !== undefined) {
      return res.status(400).json({ message: 'Use the plot booking endpoint to update booking details' });
    }
    delete updates.locked_by;
    delete updates.locked_at;
    delete updates.lock_expires_at;

    if (updates.booking_status === 'locked') {
      return res.status(400).json({ message: 'Use the plot lock endpoint to lock a plot' });
    }

    if (updates.property) {
      const property = await Property.findById(updates.property);
      if (!property) return res.status(404).json({ message: 'Property not found' });
    }

    const update = { $set: updates };
    if (updates.booking_status !== undefined) {
      update.$unset = { locked_by: 1, locked_at: 1, lock_expires_at: 1 };
      if (updates.booking_status === 'available') update.$unset.booking = 1;
    }

    const plot = await Plot.findByIdAndUpdate(req.params.id, update, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!plot) return res.status(404).json({ message: 'Plot not found' });
    if (updates.booking_status !== undefined) await schedulePlotLockExpiry();
    res.json({ plot });
  } catch (err) {
    next(err);
  }
};

export const lockPlot = async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ message: 'Invalid plot id' });
    }

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const now = new Date();
      const lockExpiresAt = new Date(now.getTime() + PLOT_LOCK_DURATION_MS);
      const plot = await Plot.findOneAndUpdate(
        {
          _id: req.params.id,
          $or: [
            { booking_status: 'available' },
            { booking_status: 'locked', lock_expires_at: { $lte: now } },
          ],
        },
        {
          $set: {
            booking_status: 'locked',
            locked_by: req.user._id,
            locked_at: now,
            lock_expires_at: lockExpiresAt,
          },
        },
        { returnDocument: 'after', runValidators: true }
      );

      if (plot) {
        await schedulePlotLockExpiry();
        return res.json({ message: 'Plot locked', plot: plotResponse(plot) });
      }

      const currentPlot = await Plot.findById(req.params.id).select('+locked_by');
      if (!currentPlot) return res.status(404).json({ message: 'Plot not found' });

      const currentTime = new Date();
      if (
        currentPlot.booking_status === 'locked' &&
        currentPlot.locked_by?.equals(req.user._id) &&
        currentPlot.lock_expires_at > currentTime
      ) {
        return res.json({
          message: 'Plot is already locked by you',
          plot: plotResponse(currentPlot),
        });
      }

      if (
        currentPlot.booking_status === 'available' ||
        (currentPlot.booking_status === 'locked' &&
          currentPlot.lock_expires_at <= currentTime)
      ) {
        continue;
      }

      return res.status(409).json({
        message:
          currentPlot.booking_status === 'locked'
            ? 'Plot is already locked'
            : `Plot cannot be locked while ${currentPlot.booking_status}`,
        booking_status: currentPlot.booking_status,
        lock_expires_at: currentPlot.lock_expires_at ?? null,
      });
    }

    return res.status(409).json({ message: 'Plot lock could not be acquired; try again' });
  } catch (err) {
    next(err);
  }
};

export const releasePlotLock = async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ message: 'Invalid plot id' });
    }

    const plot = await Plot.findOneAndUpdate(
      {
        _id: req.params.id,
        booking_status: 'locked',
        locked_by: req.user._id,
      },
      {
        $set: { booking_status: 'available' },
        $unset: { locked_by: 1, locked_at: 1, lock_expires_at: 1 },
      },
      { returnDocument: 'after', runValidators: true }
    );
    if (plot) {
      await schedulePlotLockExpiry();
      return res.json({ message: 'Plot lock released', plot: plotResponse(plot) });
    }

    const currentPlot = await Plot.findById(req.params.id).select('+locked_by');
    if (!currentPlot) return res.status(404).json({ message: 'Plot not found' });
    if (currentPlot.booking_status === 'locked') {
      return res.status(403).json({ message: 'Only the user who locked this plot can release it' });
    }

    return res.status(409).json({
      message: 'Plot is not locked',
      booking_status: currentPlot.booking_status,
    });
  } catch (err) {
    next(err);
  }
};

export const deletePlot = async (req, res, next) => {
  try {
    const plot = await Plot.findByIdAndDelete(req.params.id);
    if (!plot) return res.status(404).json({ message: 'Plot not found' });
    await schedulePlotLockExpiry();
    res.json({ message: 'Plot removed' });
  } catch (err) {
    next(err);
  }
};
