/**
 * UTC-safe date helpers.
 * Never use setHours(0,0,0,0) — it converts to LOCAL midnight which shifts
 * dates in IST/non-UTC environments (e.g. Feb 26 00:00 IST → Feb 25 18:30 UTC).
 */
const toUTC = (dateStr) => new Date(dateStr.split('T')[0] + 'T00:00:00.000Z');
const todayUTC = () => toUTC(new Date().toISOString().split('T')[0]);
const nextUTC = (d) => new Date(d.getTime() + 86_400_000);

/**
 * Middleware: Prevent booking on weekends (Saturday = 6, Sunday = 0)
 */
const preventWeekend = (req, res, next) => {
  const { date } = req.body;
  if (!date) return res.status(400).json({ success: false, message: 'Date is required' });

  const day = toUTC(date).getUTCDay(); // always use UTC day
  if (day === 0 || day === 6) {
    return res.status(400).json({
      success: false,
      message: 'Weekend bookings are not allowed (Mon–Fri only)',
    });
  }
  next();
};

/**
 * Middleware: Regular bookings can only be made up to 14 days in advance
 */
const enforce2WeekLimit = (req, res, next) => {
  const { date, bookingType } = req.body;
  if (bookingType === 'floater') return next();

  const bookingDate = toUTC(date);
  const today = todayUTC();
  const diffDays = Math.floor((bookingDate - today) / 86_400_000);

  if (diffDays < 0) {
    return res.status(400).json({ success: false, message: 'Cannot book a seat for a past date' });
  }
  if (diffDays > 14) {
    return res.status(400).json({
      success: false,
      message: 'Regular bookings can only be made up to 2 weeks (14 days) in advance',
    });
  }
  next();
};

/**
 * Middleware: Buffer/floater seats can only be booked after 10:00 AM local time
 */
const enforceFloaterAfter3PM = (req, res, next) => {
  const { bookingType } = req.body;
  if (bookingType !== 'floater') return next();

  const now = new Date();
  if (now.getHours() < 10) {
    return res.status(400).json({
      success: false,
      message: `Buffer seats can only be booked after 10:00 AM. Current time: ${now.toLocaleTimeString()}`,
    });
  }
  next();
};

/**
 * Middleware: Buffer/floater seats can be booked for any weekday in the upcoming 7 days
 */
const enforceFloaterTomorrow = (req, res, next) => {
  const { bookingType, date } = req.body;
  if (bookingType !== 'floater') return next();

  const bookingDate = toUTC(date);
  const today = todayUTC();
  const maxDate = new Date(today.getTime() + 7 * 86_400_000);

  if (bookingDate <= today) {
    return res.status(400).json({
      success: false,
      message: 'Floater seats can only be booked for upcoming days (not today or past dates)',
    });
  }
  if (bookingDate > maxDate) {
    return res.status(400).json({
      success: false,
      message: 'Floater seats can only be booked up to 7 days in advance',
    });
  }
  next();
};

/**
 * Middleware: Enforce batch schedule
 * Batch 1 (squads 1-5) → Mon / Tue / Wed
 * Batch 2 (squads 6-10) → Thu / Fri
 * Admins and floaters are exempt
 */
const enforceBatchSchedule = (req, res, next) => {
  const { bookingType, date } = req.body;
  const user = req.user;

  if (user.role === 'admin') return next();
  if (bookingType === 'floater') return next();

  const day = toUTC(date).getUTCDay(); // 1=Mon … 5=Fri
  const batch1Days = [1, 2, 3]; // Mon, Tue, Wed
  const batch2Days = [4, 5];    // Thu, Fri

  if (user.batch === 1 && !batch1Days.includes(day)) {
    return res.status(400).json({
      success: false,
      message: 'Batch 1 members (squads 1-5) can only book on Monday, Tuesday, and Wednesday',
    });
  }
  if (user.batch === 2 && !batch2Days.includes(day)) {
    return res.status(400).json({
      success: false,
      message: 'Batch 2 members (squads 6-10) can only book on Thursday and Friday',
    });
  }
  next();
};

module.exports = {
  preventWeekend,
  enforce2WeekLimit,
  enforceFloaterAfter3PM,
  enforceFloaterTomorrow,
  enforceBatchSchedule,
};
