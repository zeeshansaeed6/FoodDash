// ============================================================
// FoodDash — Express Backend Server (Port 5000)
// ============================================================
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import authRoutes from './routes/auth.js';
import locationRoutes from './routes/locations.js';
import restaurantRoutes from './routes/restaurants.js';
import orderRoutes from './routes/orders.js';
import userRoutes from './routes/user.js';
import reservationRoutes from './routes/reservations.js';
import driverRoutes from './routes/drivers.js';
import aiRoutes from './routes/ai.js';
import paymentRoutes from './routes/payments.js';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { db } from './db.js';
import { simulateTrip } from './trip.js';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json());

// Request logger middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'FoodDash Backend Server',
    version: '2.0.0',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/user', userRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/payments', paymentRoutes);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '..', 'dist');

// Serve static frontend assets if built
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
}

// 404 Fallback for API routes
app.all('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: `API endpoint ${req.originalUrl} not found` });
});

// SPA fallback for all web pages
if (fs.existsSync(distPath)) {
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Error handler: answer with JSON and never leak a stack trace
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  if (status >= 500) console.error(`[API] ${req.method} ${req.path} failed:`, err);
  res.status(status).json({ success: false, message: status < 500 ? 'Invalid request' : 'Something went wrong. Please try again.' });
});

// WebSockets Logic
const TRIP_TICKS = 36;

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  // When client joins an order tracking room
  socket.on('join_order_room', (orderId) => {
    socket.join(orderId);
    console.log(`[Socket.io] ${socket.id} joined room ${orderId}`);

    const order = db.getOrderById(orderId);
    if (!order) return;

    // There is no live GPS yet, so the rider's trip is simulated
    let tick = 0;
    const simInterval = setInterval(() => {
      tick += 1;
      const position = simulateTrip(order, tick / TRIP_TICKS);
      if (position.status === 'delivered') clearInterval(simInterval);
      io.to(orderId).emit('driver_location_update', position);
    }, 3000);

    socket.on('disconnect', () => {
      clearInterval(simInterval);
    });
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

// Start Server
if (process.env.NODE_ENV !== 'test') {
  httpServer.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 FoodDash Backend Server running at http://localhost:${PORT}`);
    console.log(`📍 Universal Location Engine: Active (Any city worldwide)`);
    console.log(`🔐 Authentication & OTP Gateway: Online`);
    console.log(`📡 WebSocket / Socket.io Engine: Online`);
    console.log(`======================================================\n`);
  });
}

export { app, httpServer };
