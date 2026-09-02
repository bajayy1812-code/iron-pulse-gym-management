const dns = require('dns');

// Fix MongoDB Atlas SRV DNS resolution
dns.setServers([
  '8.8.8.8',
  '1.1.1.1'
]);

const path = require('path');
const mongoose = require('mongoose');

require('dotenv').config({
  path: path.resolve(__dirname, '../.env')
});

/**
 * Establishes a connection to MongoDB using Mongoose.
 */
const connectDB = async () => {

  if (!process.env.MONGO_URI) {
    console.error(
      'MongoDB Connection Error: MONGO_URI is not defined. Check backend/.env'
    );

    process.exit(1);
  }

  try {

    console.log('Connecting to MongoDB...');

    const conn = await mongoose.connect(
      process.env.MONGO_URI,
      {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000
      }
    );

    console.log(
      `MongoDB Connected: ${conn.connection.host}`
    );

  } catch (error) {

    console.error(
      `MongoDB Connection Error: ${error.message}`
    );

    process.exit(1);
  }
};

module.exports = connectDB;