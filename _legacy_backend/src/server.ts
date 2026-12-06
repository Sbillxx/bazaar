import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { initSocket } from './socket';

// Load environment variables
dotenv.config();

// Initialize express app
const app = express();
const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

// Middleware configurations
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
  })
);
app.use(express.json());

// Set up public upload folder static asset serving
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Import routes
import authRoutes from './routes/authRoutes';
import boothRoutes from './routes/boothRoutes';
import bookingRoutes from './routes/bookingRoutes';
import layoutRoutes from './routes/layoutRoutes';

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/booths', boothRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/layout', layoutRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Bazaar booking engine is running' });
});

// Start listening
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Bazaar Booking backend operational at http://localhost:${PORT}`);
});
