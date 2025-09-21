# Elderly Care Activity Monitoring Backend

Production-ready backend service for monitoring elderly user activity and sending automated alerts when users are inactive for configurable periods.

## Features

- **Real-time Activity Tracking**: Track user interactions via voice, button press, app usage
- **Voice Chat Integration**: Full voice-to-voice conversation with AI using MorphAI and Gemini
- **Emergency Detection**: Automatic detection of emergency keywords in voice with immediate alerts
- **Automated Inactivity Monitoring**: Scheduled checks every 5 minutes (configurable)
- **Multi-Channel Notifications**: Email, SMS (Twilio), and Webhook support
- **Alert Management**: Track, acknowledge, and resolve alerts with full audit trail
- **User Management**: Store user profiles with emergency contacts
- **Configurable Thresholds**: Per-user inactivity thresholds and quiet hours
- **Escalation Logic**: Automatic escalation for critical cases
- **Comprehensive Logging**: Winston-based logging with file rotation

## Quick Start

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- Gmail account for email alerts (or other SMTP)
- Twilio account for SMS (optional)

### Installation

1. Clone and install dependencies:
```bash
cd backend
npm install
```

2. Copy environment configuration:
```bash
cp .env.example .env
```

3. Configure your `.env` file with your settings

4. Start MongoDB (if running locally):
```bash
mongod
```

5. Run the server:
```bash
# Development
npm run dev

# Production
npm start
```

The server will start on `http://localhost:5000`

## API Documentation

### Activity Endpoints

#### Update User Activity
```http
POST /api/activity/:userId
Content-Type: application/json

{
  "activityType": "voice" | "button" | "app" | "motion" | "manual" | "other",
  "details": "Optional activity details",
  "metadata": {}
}
```

**Response:**
```json
{
  "success": true,
  "userId": "user123",
  "lastActivity": "2024-01-20T10:30:00Z",
  "isActive": true,
  "wasReactivated": false
}
```

#### Get User Activity Status
```http
GET /api/activity/:userId
```

**Response:**
```json
{
  "success": true,
  "userId": "user123",
  "name": "John Doe",
  "lastActivity": "2024-01-20T10:30:00Z",
  "lastActivityType": "voice",
  "isActive": true,
  "inactivityMinutes": 15,
  "inactivityAlertSent": false
}
```

### User Management

#### Create/Update User
```http
POST /api/users
Content-Type: application/json

{
  "userId": "user123",
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "+1234567890",
  "emergencyContacts": [
    {
      "name": "Jane Doe",
      "relationship": "Daughter",
      "email": "jane@example.com",
      "phone": "+1234567891",
      "priority": 1
    }
  ],
  "settings": {
    "inactivityThresholdMinutes": 30,
    "alertEnabled": true,
    "quietHoursStart": "22:00",
    "quietHoursEnd": "08:00",
    "preferredAlertChannels": ["email", "sms"]
  }
}
```

#### List Users
```http
GET /api/users?active=true&limit=50&offset=0
```

### Alert Management

#### Get Alerts
```http
GET /api/alerts?userId=user123&type=inactivity&resolved=false&hours=24
```

#### Acknowledge Alert
```http
POST /api/alerts/:alertId/acknowledge
Content-Type: application/json

{
  "acknowledgedBy": "Caregiver Name",
  "notes": "Checked on user, they are fine"
}
```

#### Resolve Alert
```http
POST /api/alerts/:alertId/resolve
Content-Type: application/json

{
  "resolvedBy": "manual",
  "notes": "User confirmed active"
}
```

### Voice Chat

#### Voice-to-Voice Chat
```http
POST /api/voice-chat/:userId
Content-Type: multipart/form-data

audio: <audio file>
metadata: { optional metadata }
```

**Response:** Audio file with AI voice response

#### Text-to-Speech
```http
POST /api/text-to-speech/:userId
Content-Type: application/json

{
  "text": "Text to convert to speech",
  "voice": "default" | "male" | "female" | "energetic" | "soothing"
}
```

**Response:** Audio file (MP3)

#### Speech-to-Text
```http
POST /api/speech-to-text/:userId
Content-Type: multipart/form-data

audio: <audio file>
```

**Response:**
```json
{
  "success": true,
  "text": "Transcribed text",
  "timestamp": "2024-01-20T10:30:00Z"
}
```

### Monitoring

#### Get Monitoring Status
```http
GET /api/monitoring/status
```

**Response:**
```json
{
  "success": true,
  "monitoring": {
    "isRunning": true,
    "checkInterval": 5,
    "inactivityThreshold": 30
  },
  "users": {
    "total": 10,
    "active": 8,
    "inactive": 2
  },
  "alerts": {
    "recent24h": 5,
    "unresolved": 1
  }
}
```

#### Manual Check
```http
POST /api/monitoring/check
```

## Configuration

### Environment Variables

Key configuration options in `.env`:

```bash
# Monitoring Settings
INACTIVITY_THRESHOLD_MINUTES=30  # Default inactivity threshold
CHECK_INTERVAL_MINUTES=5         # How often to check for inactive users
MAX_ALERT_FREQUENCY_HOURS=2      # Minimum hours between alerts for same user

# Email Settings
EMAIL_ENABLED=true
EMAIL_SERVICE=gmail
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password  # Use App Password for Gmail
ALERT_EMAIL_TO=caregiver@example.com,family@example.com

# SMS Settings (Twilio)
SMS_ENABLED=true
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
TWILIO_PHONE_NUMBER=+1234567890
ALERT_SMS_TO=+1234567890

# Webhook Settings
WEBHOOK_ENABLED=true
WEBHOOK_URL=https://your-webhook.com/alerts
WEBHOOK_SECRET=your-secret

# Voice Chat Settings
MORPHAI_API_KEY=your-morphai-api-key
GEMINI_API_KEY=your-gemini-api-key
VOICE_PROFILE_DEFAULT=female-soft
EMERGENCY_AUTO_ALERT=true
```

## Alert Logic

1. **Activity Tracking**: Every user interaction updates `lastActivity` timestamp
2. **Scheduled Checks**: Every 5 minutes, the system checks for inactive users
3. **Inactivity Detection**: Users inactive longer than threshold trigger alerts
4. **Multi-Channel Alerts**: Notifications sent via configured channels (email/SMS/webhook)
5. **Escalation**: Users inactive >2x threshold trigger critical alerts
6. **Reactivation**: When user becomes active, alerts auto-resolve

## Webhook Integration

Webhooks receive POST requests with this payload:

```json
{
  "timestamp": "2024-01-20T10:30:00Z",
  "alertType": "inactivity",
  "severity": "medium",
  "user": {
    "userId": "user123",
    "name": "John Doe",
    "lastActivity": "2024-01-20T09:00:00Z",
    "inactivityMinutes": 90
  },
  "message": "John Doe has been inactive for 90 minutes",
  "metadata": {}
}
```

Headers include:
- `X-Webhook-Signature`: HMAC-SHA256 signature
- `X-Alert-Type`: Alert type
- `X-User-Id`: User ID

## Database Schema

### User Collection
- Stores user profiles, settings, emergency contacts
- Tracks last activity and alert status
- Supports per-user configuration

### AlertLog Collection
- Complete audit trail of all alerts
- Tracks notification channels and status
- Supports acknowledgments and resolutions

## Monitoring & Logs

Logs are stored in `backend/logs/`:
- `combined.log`: All logs
- `error.log`: Error logs only
- `activity.log`: Activity-specific logs
- `exceptions.log`: Uncaught exceptions

## Production Deployment

1. Set `NODE_ENV=production`
2. Use process manager (PM2):
```bash
npm install -g pm2
pm2 start server.js --name elderly-care-backend
pm2 save
pm2 startup
```

3. Configure reverse proxy (Nginx):
```nginx
location /api {
    proxy_pass http://localhost:5000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
}
```

4. Set up SSL/TLS certificates
5. Configure MongoDB replica set for high availability
6. Set up monitoring (e.g., Datadog, New Relic)

## Voice Chat Features

### Emergency Detection
The system automatically detects emergency keywords in voice conversations:
- Keywords: help, emergency, pain, hurt, fall, fallen, can't breathe, chest pain
- Automatic alert generation with severity levels
- Immediate notification to emergency contacts
- Full conversation transcript in alert logs

### Voice Profiles
Customizable voice profiles for elderly users:
- `female-soft`: Default, gentle and clear
- `male-calm`: Calm male voice
- `female-warm`: Warm and friendly
- `female-energetic`: More energetic tone
- `female-soothing`: Very calm and soothing

### Conversation Context
- Maintains conversation history for 30 minutes
- Context-aware responses
- Automatic activity tracking
- Privacy-focused with easy context clearing

## Testing

Test the system using curl:

```bash
# Create user
curl -X POST http://localhost:5000/api/users \
  -H "Content-Type: application/json" \
  -d '{"userId":"test1","name":"Test User"}'

# Update activity
curl -X POST http://localhost:5000/api/activity/test1 \
  -H "Content-Type: application/json" \
  -d '{"activityType":"button"}'

# Check status
curl http://localhost:5000/api/activity/test1

# Trigger manual check
curl -X POST http://localhost:5000/api/monitoring/check

# Test voice system
curl -X POST http://localhost:5000/api/voice/test

# Send voice message (requires audio file)
curl -X POST http://localhost:5000/api/voice-chat/test1 \
  -F "audio=@test-audio.wav"
```

## Security Considerations

- Use HTTPS in production
- Implement authentication (JWT tokens)
- Rate limiting enabled
- Input validation on all endpoints
- HMAC signatures for webhooks
- Environment variables for secrets
- Helmet.js for security headers

## Support

For issues or questions, please check the logs first:
```bash
tail -f backend/logs/combined.log
```

## License

MIT