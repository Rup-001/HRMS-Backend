require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');

const routes = require('./routes');
const passport = require('./middleware/auth');

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || true,
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize());
app.use('/uploads', express.static(path.resolve(__dirname, 'uploads')));
app.use('/api', routes);

// Health check
app.get('/', (req, res) => res.json({
  message: 'HRMS API Running',
  uptime: process.uptime(),
  timestamp: new Date().toISOString()
}));

module.exports = app;