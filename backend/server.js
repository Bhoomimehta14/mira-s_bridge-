/**
 * Elderly Care Backend Server
 * Main server file with Express configuration
 */

import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Import routes and services
import activityRoutes from './routes/activityRoutes.js';
import voiceChatRoutes from './routes/voiceChatRoutes.js';
import assemblyVoiceRoutes from './routes/assemblyVoiceRoutes.js';
import speechRoutes from './routes/speechRoutes.js';
import activityMonitor from './services/activityMonitor.js';
import realtimeVoiceService from './services/realtimeVoiceService.js';
import logger from './utils/logger.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create Express app
const app = express();
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || 'localhost';

/**
 * Middleware Configuration
 */

// Security middleware
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'];
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: process.env.CORS_CREDENTIALS === 'true',
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  // Custom morgan token for user ID
  morgan.token('user-id', (req) => req.params.userId || 'anonymous');

  const morganFormat = ':remote-addr - :user-id [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] - :response-time ms';

  app.use(morgan(morganFormat, {
    stream: {
      write: (message) => logger.info(message.trim())
    }
  }));
}

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);

/**
 * MongoDB Connection
 */
const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/elderly-care';

    // Skip MongoDB if not configured
    if (mongoUri === 'SKIP_MONGODB') {
      logger.warn('MongoDB skipped - running without database');
      return;
    }

    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });

    logger.info('MongoDB connected successfully');

    // Handle connection events
    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB reconnected');
    });

  } catch (error) {
    logger.error('MongoDB connection failed:', error);
    process.exit(1);
  }
};

/**
 * Routes
 */

// Health check endpoint
app.get('/health', (req, res) => {
  const health = {
    status: 'UP',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    mongodb: process.env.MONGODB_URI === 'SKIP_MONGODB' ? 'Skipped' : (mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'),
    monitoring: activityMonitor.isRunning ? 'Active' : 'Inactive'
  };

  res.json(health);
});

// API Routes
app.use('/api', activityRoutes);
app.use('/api', voiceChatRoutes);
app.use('/api', assemblyVoiceRoutes);
app.use('/api', speechRoutes);

// Welcome route
app.get('/', (req, res) => {
  res.json({
    name: 'Elderly Care Backend API',
    version: '1.0.0',
    status: 'Running',
    endpoints: {
      health: '/health',
      activity: {
        update: 'POST /api/activity/:userId',
        get: 'GET /api/activity/:userId',
        users: 'GET /api/users',
        createUser: 'POST /api/users'
      },
      alerts: {
        list: 'GET /api/alerts',
        acknowledge: 'POST /api/alerts/:alertId/acknowledge',
        resolve: 'POST /api/alerts/:alertId/resolve'
      },
      monitoring: {
        status: 'GET /api/monitoring/status',
        check: 'POST /api/monitoring/check'
      },
      voice: {
        chat: 'POST /api/voice-chat/:userId',
        textToSpeech: 'POST /api/text-to-speech/:userId',
        speechToText: 'POST /api/speech-to-text/:userId',
        context: 'GET /api/voice/context/:userId',
        test: 'POST /api/voice/test'
      },
      speech: {
        transcribe: 'POST /api/speech/transcribe',
        providers: 'GET /api/speech/providers',
        languages: 'GET /api/speech/languages',
        test: 'GET /api/speech/test',
        browser: 'POST /api/speech/browser'
      },
      assemblyAI: {
        transcribe: 'POST /api/assembly/transcribe',
        test: 'GET /api/assembly/test',
        realtime: 'POST /api/assembly/realtime/start'
      },
      websocket: {
        voice: 'ws://localhost:5000/ws/voice'
      }
    },
    documentation: 'See README.md for detailed API documentation'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.originalUrl}`,
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', {
    error: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip
  });

  res.status(err.status || 500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong',
    timestamp: new Date().toISOString()
  });
});

/**
 * Graceful Shutdown
 */
const gracefulShutdown = async (signal) => {
  logger.info(`${signal} received, starting graceful shutdown...`);

  // Stop accepting new connections
  server.close(() => {
    logger.info('HTTP server closed');
  });

  // Stop activity monitor
  activityMonitor.stop();

  // Close MongoDB connection
  await mongoose.connection.close();
  logger.info('MongoDB connection closed');

  // Exit process
  process.exit(0);
};

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('UNHANDLED_REJECTION');
});

/**
 * Start Server
 */
let server;

const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Start activity monitoring only if MongoDB is connected
    if (process.env.MONGODB_URI !== 'SKIP_MONGODB') {
      activityMonitor.start();
    }

    // Start Express server
    server = app.listen(PORT, HOST, () => {
      logger.info(`Server running on http://${HOST}:${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`Activity monitoring: Every ${process.env.CHECK_INTERVAL_MINUTES || 5} minutes`);
      logger.info(`Inactivity threshold: ${process.env.INACTIVITY_THRESHOLD_MINUTES || 30} minutes`);

      // Initialize WebSocket server for real-time voice
      realtimeVoiceService.initialize(server);
      logger.info('WebSocket server initialized at ws://localhost:5000/ws/voice');
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server
startServer();
