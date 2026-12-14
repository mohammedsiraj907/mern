const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not set");
  }

  await mongoose.connect(uri, {
    autoIndex: process.env.NODE_ENV !== "production",
  });

  console.log(`MongoDB Atlas connected: ${mongoose.connection.host}`);
};

module.exports = connectDB;
