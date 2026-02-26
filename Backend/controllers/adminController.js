const Booking = require('../models/Booking');
const User = require('../models/User');

const toUTC = (str) => new Date(str + 'T00:00:00.000Z');
const todayUTCStr = () => new Date().toISOString().split('T')[0];

// @desc    Get overall system stats (for a given date; defaults to today)
// @route   GET /api/admin/stats?date=YYYY-MM-DD
// @access  Admin
const getStats = async (req, res) => {
  try {
    const dateStr = req.query.date || todayUTCStr();
    const targetDate = toUTC(dateStr);
    const nextDay = new Date(targetDate.getTime() + 86_400_000);

    // Selected date bookings
    const dayTotal = await Booking.countDocuments({ date: { $gte: targetDate, $lt: nextDay }, status: 'booked' });
    const dayFloater = await Booking.countDocuments({ date: { $gte: targetDate, $lt: nextDay }, status: 'booked', bookingType: 'floater' });
    const dayRegular = dayTotal - dayFloater;

    // All time stats
    const totalBookingsEver = await Booking.countDocuments({ status: 'booked' });
    const totalCancellations = await Booking.countDocuments({ status: 'cancelled' });
    const totalUsers = await User.countDocuments({ role: 'employee' });

    res.json({
      success: true,
      stats: {
        today: {
          date: dateStr,
          total: dayTotal,
          regular: dayRegular,
          floater: dayFloater,
          available: 50 - dayTotal,
          utilizationPercent: Math.round((dayTotal / 50) * 100),
        },
        allTime: {
          totalBookings: totalBookingsEver,
          totalCancellations,
          totalEmployees: totalUsers,
        },
      },
    });
  } catch (error) {
    console.error('Admin stats error:', error);
    res.status(500).json({ success: false, message: 'Error fetching stats' });
  }
};

// @desc    Get bookings per day (last 14 days + next 14 days)
// @route   GET /api/admin/bookings-per-day
// @access  Admin
const getBookingsPerDay = async (req, res) => {
  try {
    const start = new Date();
    start.setDate(start.getDate() - 7);
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setDate(end.getDate() + 14);
    end.setHours(23, 59, 59, 999);

    const bookings = await Booking.aggregate([
      {
        $match: {
          date: { $gte: start, $lte: end },
          status: 'booked',
        },
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            bookingType: '$bookingType',
          },
          count: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: '$_id.date',
          regular: {
            $sum: { $cond: [{ $eq: ['$_id.bookingType', 'regular'] }, '$count', 0] },
          },
          floater: {
            $sum: { $cond: [{ $eq: ['$_id.bookingType', 'floater'] }, '$count', 0] },
          },
          total: { $sum: '$count' },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const result = bookings.map((b) => ({
      date: b._id,
      regular: b.regular,
      floater: b.floater,
      total: b.total,
      available: 50 - b.total,
      utilizationPercent: Math.round((b.total / 50) * 100),
    }));

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Bookings per day error:', error);
    res.status(500).json({ success: false, message: 'Error fetching bookings per day' });
  }
};

// @desc    Get all bookings for a specific date
// @route   GET /api/admin/bookings?date=YYYY-MM-DD
// @access  Admin
const getAllBookingsForDate = async (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ success: false, message: 'Date is required' });

  try {
    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const bookings = await Booking.find({
      date: { $gte: targetDate, $lt: nextDay },
    })
      .populate('userId', 'name email squad batch')
      .populate('seatId', 'seatNumber type')
      .sort({ 'seatId.seatNumber': 1 });

    res.json({
      success: true,
      count: bookings.length,
      bookings: bookings.map((b) => ({
        id: b._id,
        date: b.date,
        bookingType: b.bookingType,
        status: b.status,
        seat: {
          seatNumber: b.seatId?.seatNumber,
          type: b.seatId?.type,
        },
        user: {
          name: b.userId?.name,
          email: b.userId?.email,
          squad: b.userId?.squad,
          batch: b.userId?.batch,
        },
      })),
    });
  } catch (error) {
    console.error('Get all bookings error:', error);
    res.status(500).json({ success: false, message: 'Error fetching bookings' });
  }
};

// @desc    Get squad-wise utilization
// @route   GET /api/admin/squad-stats
// @access  Admin
const getSquadStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const stats = await Booking.aggregate([
      {
        $match: {
          date: { $gte: thirtyDaysAgo },
          status: 'booked',
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $group: {
          _id: '$user.squad',
          totalBookings: { $sum: 1 },
          memberCount: { $addToSet: '$userId' },
        },
      },
      {
        $project: {
          squad: '$_id',
          totalBookings: 1,
          uniqueMembers: { $size: '$memberCount' },
        },
      },
      { $sort: { squad: 1 } },
    ]);

    res.json({ success: true, squadStats: stats });
  } catch (error) {
    console.error('Squad stats error:', error);
    res.status(500).json({ success: false, message: 'Error fetching squad stats' });
  }
};

module.exports = { getStats, getBookingsPerDay, getAllBookingsForDate, getSquadStats };
