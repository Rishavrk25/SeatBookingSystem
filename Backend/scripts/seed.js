const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');

const path = require('path');
dotenv.config({ path: path.join(__dirname, '../.env') });


const User = require('../models/User');
const Seat = require('../models/Seat');
const Booking = require('../models/Booking');

const connectDB = async () => {
  let uri;
  if (process.env.MONGO_URI) {
    uri = process.env.MONGO_URI;
  } else {
    const dbName = process.env.DB_NAME || 'seat_booking';
    const url = new URL(process.env.DB_URL);
    url.pathname = '/' + dbName;
    uri = url.toString();
  }
  await mongoose.connect(uri);
  console.log('✅ MongoDB connected');
};

const seedSeats = async () => {
  await Seat.deleteMany({});
  const seats = [];

  // Seats 1-40: regular
  for (let i = 1; i <= 40; i++) {
    seats.push({ seatNumber: i, type: 'regular' });
  }
  // Seats 41-50: buffer
  for (let i = 41; i <= 50; i++) {
    seats.push({ seatNumber: i, type: 'buffer' });
  }

  await Seat.insertMany(seats);
  console.log(`✅ Seeded ${seats.length} seats (40 regular + 10 buffer)`);
  return await Seat.find({});
};

const seedUsers = async () => {
  await User.deleteMany({});
  const users = [];

  // 2 Admin accounts
  users.push(
    {
      name: 'Admin User',
      email: 'admin@company.com',
      password: await bcrypt.hash('admin123', 12),
      squad: 1,
      batch: 1,
      role: 'admin',
    },
    {
      name: 'HR Admin',
      email: 'hradmin@company.com',
      password: await bcrypt.hash('admin123', 12),
      squad: 1,
      batch: 1,
      role: 'admin',
    }
  );

  // 10 squads × 8 employees = 80 employees
  const squadNames = [
    'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon',
    'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa',
  ];

  for (let squad = 1; squad <= 10; squad++) {
    const batch = squad <= 5 ? 1 : 2;
    for (let member = 1; member <= 8; member++) {
      const empNum = (squad - 1) * 8 + member;
      users.push({
        name: `${squadNames[squad - 1]} Employee ${member}`,
        email: `emp${empNum}@company.com`,
        password: await bcrypt.hash('password123', 12),
        squad,
        batch,
        role: 'employee',
      });
    }
  }

  await User.insertMany(users);
  console.log(`✅ Seeded ${users.length} users (2 admins + 80 employees)`);
  return await User.find({ role: 'employee' });
};

const seedBookings = async (employees, seats) => {
  await Booking.deleteMany({});

  const regularSeats = seats.filter((s) => s.type === 'regular');
  const bookings = [];

  // Always build dates as UTC midnight strings to match UTC queries in the API
  const todayUTCStr = new Date().toISOString().split('T')[0]; // e.g. "2026-02-26"
  const toUTC = (str) => new Date(str + 'T00:00:00.000Z');
  const addDays = (str, n) => {
    const d = new Date(str + 'T00:00:00.000Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().split('T')[0];
  };

  // Find next Monday (UTC)
  const todayUTCDay = new Date(todayUTCStr + 'T00:00:00.000Z').getUTCDay(); // 0=Sun
  const daysUntilMon = todayUTCDay === 0 ? 1 : (8 - todayUTCDay) % 7 || 7;
  const nextMondayStr = addDays(todayUTCStr, daysUntilMon);

  const batch1Dates = [0, 1, 2].map((offset) => toUTC(addDays(nextMondayStr, offset))); // Mon Tue Wed
  const batch2Dates = [3, 4].map((offset) => toUTC(addDays(nextMondayStr, offset))); // Thu Fri

  let seatIndex = 0;

  // Book seats for Batch 1 employees (squads 1-5) — Mon/Tue/Wed
  const batch1Employees = employees.filter((e) => e.batch === 1).slice(0, 20); // first 20
  for (const date of batch1Dates) {
    seatIndex = 0;
    for (const emp of batch1Employees) {
      if (seatIndex >= regularSeats.length) break;
      bookings.push({
        userId: emp._id,
        seatId: regularSeats[seatIndex]._id,
        date: new Date(date),
        bookingType: 'regular',
        status: 'booked',
      });
      seatIndex++;
    }
  }

  // Book seats for Batch 2 employees (squads 6-10) — Thu/Fri
  const batch2Employees = employees.filter((e) => e.batch === 2).slice(0, 20); // first 20
  for (const date of batch2Dates) {
    seatIndex = 0;
    for (const emp of batch2Employees) {
      if (seatIndex >= regularSeats.length) break;
      bookings.push({
        userId: emp._id,
        seatId: regularSeats[seatIndex]._id,
        date: new Date(date),
        bookingType: 'regular',
        status: 'booked',
      });
      seatIndex++;
    }
  }

  if (bookings.length > 0) {
    await Booking.insertMany(bookings);
  }
  console.log(`✅ Seeded ${bookings.length} sample bookings for next week`);
};

const main = async () => {
  try {
    await connectDB();
    const seats = await seedSeats();
    const employees = await seedUsers();
    await seedBookings(employees, seats);
    console.log('\n🎉 Database seeded successfully!');
    console.log('\n📋 Test Credentials:');
    console.log('   Admin:    admin@company.com      / admin123');
    console.log('   Admin:    hradmin@company.com    / admin123');
    console.log('   Batch 1:  emp1@company.com       / password123  (Squad 1, Mon/Tue/Wed)');
    console.log('   Batch 2:  emp41@company.com      / password123  (Squad 6, Thu/Fri)');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exit(1);
  }
};

main();
