const Seat = require('../models/Seat');
const Booking = require('../models/Booking');

// @desc    Get seat availability for a specific date
// @route   GET /api/seats/availability?date=YYYY-MM-DD
// @access  Private
const getAvailability = async (req, res) => {
  const { date } = req.query;

  if (!date) {
    return res.status(400).json({ success: false, message: 'Date query parameter is required' });
  }

  try {
    // Always parse date as UTC midnight — never use setHours which shifts to local timezone
    const targetDate = new Date(date + 'T00:00:00.000Z');
    const nextDay = new Date(targetDate.getTime() + 86_400_000);

    // Get all active bookings for that day
    const activeBookings = await Booking.find({
      date: { $gte: targetDate, $lt: nextDay },
      status: 'booked',
    }).populate('seatId', 'seatNumber type');

    const totalBooked = activeBookings.length;
    const regularBooked = activeBookings.filter((b) => b.bookingType === 'regular').length;
    const floaterBooked = activeBookings.filter((b) => b.bookingType === 'floater').length;

    // Cancelled regular bookings that became buffer
    const cancelledRegular = await Booking.find({
      date: { $gte: targetDate, $lt: nextDay },
      status: 'cancelled',
      bookingType: 'regular',
      convertedToBuffer: true,
    }).countDocuments();

    const totalRegularSeats = 40;
    const totalBufferSeats = 10;
    const totalCapacity = 50;

    // Available buffer = original 10 + cancelled regular slots
    const totalBuffer = totalBufferSeats + cancelledRegular;
    const availableBuffer = totalBuffer - floaterBooked;
    const availableRegular = totalRegularSeats - regularBooked;
    const availableTotal = totalCapacity - totalBooked;

    // Check if after 10 AM (floater bookings open)
    const now = new Date();
    const isAfter3PM = now.getHours() >= 10;

    // Day of week
    const dayOfWeek = targetDate.getDay(); // 0=Sun, 1=Mon...6=Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    res.json({
      success: true,
      date: targetDate.toISOString().split('T')[0],
      isWeekend,
      totalCapacity,
      totalBooked,
      availableTotal: Math.max(0, availableTotal),
      regular: {
        total: totalRegularSeats,
        booked: regularBooked,
        available: Math.max(0, availableRegular),
      },
      buffer: {
        total: totalBuffer,
        booked: floaterBooked,
        available: Math.max(0, availableBuffer),
        isOpenForBooking: isAfter3PM,
      },
      utilizationPercent: Math.round((totalBooked / totalCapacity) * 100),
      bookings: activeBookings.map((b) => ({
        bookingId: b._id,
        seatNumber: b.seatId?.seatNumber,
        seatType: b.seatId?.type,
        bookingType: b.bookingType,
      })),
    });
  } catch (error) {
    console.error('Availability error:', error);
    res.status(500).json({ success: false, message: 'Error fetching availability' });
  }
};

module.exports = { getAvailability };
