const mongoose = require('mongoose');

const buildURI = () => {
  if (process.env.MONGO_URI) return process.env.MONGO_URI;
  if (!process.env.DB_URL) throw new Error('No DB_URL or MONGO_URI set in .env');

  // Insert DB name before query string: mongodb+srv://host/DBNAME?params
  const dbName = process.env.DB_NAME || 'seat_booking';
  const url = new URL(process.env.DB_URL);
  url.pathname = '/' + dbName;               // replaces any existing path
  return url.toString();
};

const connectDB = async () => {
  try {
    const uri = buildURI();
    const conn = await mongoose.connect(uri);
    console.log(`✅ MongoDB Connected: ${conn.connection.host} → DB: ${conn.connection.db.databaseName}`);
  } catch (error) {
    console.error(`❌ MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
