import mongoose from 'mongoose';
import { Client, LEAD_STATUSES, LEAD_SOURCES } from '../models/client.model.js';
import { Property } from '../models/property.model.js';
import {
  escapeRegex,
  getListOptions,
  getPaginationMetadata,
} from '../utils/listQuery.js';

const CLIENT_FIELDS = [
  'customer_name',
  'phone_number',
  'email',
  'lead_source',
  'interested_properties',
  'preferred_plot_size',
  'min_budget',
  'max_budget',
  'initial_enquiry_notes',
];

const CLIENT_REQUIRED = ['customer_name', 'phone_number', 'lead_source'];

const checkProperties = async (propertyIds) => {
  if (!Array.isArray(propertyIds)) return 'interested_properties must be an array';
  if (propertyIds.some((id) => !mongoose.isObjectIdOrHexString(id))) {
    return 'interested_properties must contain valid property ids';
  }
  const uniqueIds = [...new Set(propertyIds.map(String))];
  const found = await Property.countDocuments({ _id: { $in: uniqueIds } });
  return found === uniqueIds.length ? '' : 'One or more properties were not found';
};

const populatedClientQuery = (query) =>
  query.populate('interested_properties', 'name code city location');

export const listClients = async (req, res, next) => {
  try {
    const options = getListOptions(req.query);
    if (options.error) return res.status(400).json({ message: options.error });

    const filter = {};
    if (options.search) {
      const search = new RegExp(escapeRegex(options.search), 'i');
      filter.$or = ['customer_name', 'phone_number', 'email', 'lead_source', 'lead_status']
        .map((field) => ({ [field]: search }));
    }

    const [clients, count] = await Promise.all([
      populatedClientQuery(
        Client.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(options.skip)
          .limit(options.limit)
      ),
      Client.countDocuments(filter),
    ]);

    res.json({
      count,
      clients,
      pagination: getPaginationMetadata(options.page, options.limit, count),
    });
  } catch (err) {
    next(err);
  }
};

export const getClient = async (req, res, next) => {
  try {
    const client = await populatedClientQuery(Client.findById(req.params.id));
    if (!client) return res.status(404).json({ message: 'Client not found' });
    res.json({ client });
  } catch (err) {
    next(err);
  }
};

export const createClient = async (req, res, next) => {
  try {
    const absent = CLIENT_REQUIRED.filter(
      (field) => req.body[field] === undefined || req.body[field] === ''
    );
    if (absent.length) {
      return res.status(400).json({ message: `${absent.join(', ')} required` });
    }
    if (!LEAD_SOURCES.includes(req.body.lead_source)) {
      return res.status(400).json({
        message: `lead_source must be one of: ${LEAD_SOURCES.join(', ')}`,
      });
    }

    const propertyIds = req.body.interested_properties ?? [];
    const propertyError = await checkProperties(propertyIds);
    if (propertyError) return res.status(400).json({ message: propertyError });

    if (
      req.body.min_budget !== undefined &&
      req.body.max_budget !== undefined &&
      Number(req.body.min_budget) > Number(req.body.max_budget)
    ) {
      return res.status(400).json({ message: 'min_budget cannot exceed max_budget' });
    }

    const data = Object.fromEntries(
      CLIENT_FIELDS.filter((field) => req.body[field] !== undefined)
        .map((field) => [field, req.body[field]])
    );
    const client = await Client.create(data);
    await client.populate('interested_properties', 'name code city location');
    res.status(201).json({ client });
  } catch (err) {
    next(err);
  }
};

export const updateClientLead = async (req, res, next) => {
  try {
    const allowedFields = ['lead_status', 'follow_up_remarks'];
    const providedFields = Object.keys(req.body);
    if (
      !providedFields.length ||
      providedFields.some((field) => !allowedFields.includes(field))
    ) {
      return res.status(400).json({
        message: 'Only lead_status and follow_up_remarks can be updated',
      });
    }

    if (
      req.body.lead_status !== undefined &&
      !LEAD_STATUSES.includes(req.body.lead_status)
    ) {
      return res.status(400).json({
        message: `lead_status must be one of: ${LEAD_STATUSES.join(', ')}`,
      });
    }

    const client = await Client.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: 'after', runValidators: true }
    );
    if (!client) return res.status(404).json({ message: 'Client not found' });
    res.json({ client });
  } catch (err) {
    next(err);
  }
};
