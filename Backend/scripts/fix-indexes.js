/**
 * One-time migration: drops the old {userId, date} unique index
 * and recreates it as a partial index (status: 'booked' only).
 * This allows users to re-book on a day they previously cancelled.
 */
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Booking = require('../models/Booking');

const main = async () => {
  const uri = process.env.MONGO_URI || (() => {
    const url = new URL(process.env.DB_URL);
    url.pathname = '/' + (process.env.DB_NAME || 'seat_booking');
    return url.toString();
  })();

  await mongoose.connect(uri);
  console.log('✅ Connected to MongoDB');

  const col = mongoose.connection.collection('bookings');

  // List current indexes so we can see what exists
  const before = await col.indexes();
  console.log('\nℹ️  Indexes BEFORE:');
  before.forEach(idx => console.log(' -', idx.name, JSON.stringify(idx.key), idx.unique ? '(unique)' : '', idx.partialFilterExpression ? `partial:${JSON.stringify(idx.partialFilterExpression)}` : ''));

  // Drop ALL indexes (keeps _id). Mongoose will recreate correct ones via syncIndexes.
  try {
    await col.dropIndexes();
    console.log('\n✅ Dropped all non-_id indexes');
  } catch (err) {
    console.log('\n⚠️  dropIndexes error (may be harmless):', err.message);
  }

  // syncIndexes creates schema-defined indexes and drops any extras
  await Booking.syncIndexes();
  console.log('✅ Recreated indexes from schema');

  const after = await col.indexes();
  console.log('\nℹ️  Indexes AFTER:');
  after.forEach(idx => console.log(' -', idx.name, JSON.stringify(idx.key), idx.unique ? '(unique)' : '', idx.partialFilterExpression ? `partial:${JSON.stringify(idx.partialFilterExpression)}` : ''));

  await mongoose.disconnect();
  console.log('\n🎉 Done — re-booking after cancel is now allowed.');
};

main().catch(err => { console.error(err); process.exit(1); });
