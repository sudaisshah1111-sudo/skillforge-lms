require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');


(async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const exists = await User.findOne({ email: process.env.ADMIN_EMAIL });
    if (exists) {
      console.log('Admin already exists:', exists.email);
    } else {
      await User.create({
        name: 'Platform Admin',
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        role: 'admin',
        isApproved: true,
      });
      console.log('Admin created:', process.env.ADMIN_EMAIL);
    }
  } catch (err) {
    console.error(err.message);
  } finally {
    await mongoose.disconnect();
  }
})();