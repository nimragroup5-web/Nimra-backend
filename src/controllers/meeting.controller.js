import { pathToFileURL } from 'node:url';
import { Meeting } from '../models/meeting.model.js';
import { Plot } from '../models/property.model.js';
import { User } from '../models/user.model.js';

const STATUSES = ['pending', 'completed', 'cancelled'];
const LEAD_MS = 30 * 60 * 1000;

export const meetingTimeError = (value, now = Date.now()) => {
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return 'meeting_time must be a valid date';
  if (time.getTime() < now + LEAD_MS) {
    return 'meeting_time must be at least 30 minutes from now';
  }
  return '';
};

const missing = (body, fields) =>
  fields.filter((field) => body[field] === undefined || body[field] === '');

const ensureClientAndPlot = async (clientId, plotId) => {
  const client = await User.findOne({ _id: clientId, role: 'client' });
  if (!client) return 'Client not found';

  const plot = await Plot.findById(plotId);
  if (!plot) return 'Plot not found';

  return '';
};

export const listMeetings = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.client) filter.client = req.query.client;
    if (req.query.plot) filter.plot = req.query.plot;
    if (req.query.status) filter.status = req.query.status;

    const meetings = await Meeting.find(filter)
      .populate('client', 'full_name email phone_number')
      .populate('plot', 'plot_number property')
      .sort({ meeting_time: 1 });

    res.json({ count: meetings.length, meetings });
  } catch (err) {
    next(err);
  }
};

export const getMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id)
      .populate('client', 'full_name email phone_number')
      .populate('plot', 'plot_number property');
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });
    res.json({ meeting });
  } catch (err) {
    next(err);
  }
};

export const createMeeting = async (req, res, next) => {
  try {
    const absent = missing(req.body, ['client', 'title', 'plot', 'meeting_time']);
    if (absent.length) {
      return res.status(400).json({ message: `${absent.join(', ')} required` });
    }

    const timeError = meetingTimeError(req.body.meeting_time);
    if (timeError) return res.status(400).json({ message: timeError });

    const refError = await ensureClientAndPlot(req.body.client, req.body.plot);
    if (refError) return res.status(404).json({ message: refError });

    const meeting = await Meeting.create({
      client: req.body.client,
      title: req.body.title,
      plot: req.body.plot,
      meeting_time: req.body.meeting_time,
      location: req.body.location,
      notes: req.body.notes,
    });

    res.status(201).json({ meeting });
  } catch (err) {
    next(err);
  }
};

export const updateMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });

    if (req.body.meeting_time !== undefined) {
      const timeError = meetingTimeError(req.body.meeting_time);
      if (timeError) return res.status(400).json({ message: timeError });
      meeting.meeting_time = req.body.meeting_time;
    }

    const clientId = req.body.client ?? meeting.client;
    const plotId = req.body.plot ?? meeting.plot;
    if (req.body.client !== undefined || req.body.plot !== undefined) {
      const refError = await ensureClientAndPlot(clientId, plotId);
      if (refError) return res.status(404).json({ message: refError });
      meeting.client = clientId;
      meeting.plot = plotId;
    }

    if (req.body.title !== undefined) meeting.title = req.body.title;
    if (req.body.location !== undefined) meeting.location = req.body.location;
    if (req.body.notes !== undefined) meeting.notes = req.body.notes;

    await meeting.save();
    res.json({ meeting });
  } catch (err) {
    next(err);
  }
};

export const updateMeetingStatus = async (req, res, next) => {
  try {
    if (!STATUSES.includes(req.body.status)) {
      return res.status(400).json({
        message: 'status must be pending, completed, or cancelled',
      });
    }

    const meeting = await Meeting.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { returnDocument: 'after', runValidators: true }
    );
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });
    res.json({ meeting });
  } catch (err) {
    next(err);
  }
};

export const deleteMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findByIdAndDelete(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found' });
    res.json({ message: 'Meeting removed' });
  } catch (err) {
    next(err);
  }
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const now = Date.parse('2026-01-01T00:00:00Z');
  console.assert(meetingTimeError('nope', now), 'invalid date');
  console.assert(meetingTimeError(new Date(now + 29 * 60 * 1000).toISOString(), now), 'too soon');
  console.assert(!meetingTimeError(new Date(now + 30 * 60 * 1000).toISOString(), now), 'exactly 30');
}
