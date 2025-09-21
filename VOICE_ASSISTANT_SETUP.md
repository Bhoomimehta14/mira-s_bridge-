# Voice Assistant Setup Guide

## Overview
The Grandma's Bridge project includes a comprehensive voice assistant system with:
- **Speech-to-Text**: Assembly AI for accurate elderly voice transcription
- **AI Responses**: Google Gemini for intelligent conversational responses
- **Text-to-Speech**: Murf AI for natural voice synthesis (with browser TTS fallback)
- **Real-time Processing**: WebSocket support for live transcription

## Current Status

### ✅ What's Working
1. **Backend Server**: Running at http://localhost:5000
2. **Frontend Application**: Running at http://localhost:3000
3. **Gemini AI**: Configured and working (API key in .env)
4. **Basic Voice Recording**: Working with browser MediaRecorder API
5. **WebSocket Server**: Ready for real-time transcription at ws://localhost:5000/ws/voice

### ⚠️ Needs Configuration
1. **Assembly AI**: Requires API key for speech-to-text
2. **Murf AI**: API key is set but may need validation

## Quick Start

### Step 1: Add Assembly AI API Key

1. Sign up at [assemblyai.com](https://www.assemblyai.com)
2. Get your API key from the dashboard
3. Add to `backend/.env`:
   ```
   ASSEMBLYAI_API_KEY=your_actual_api_key_here
   ```
4. Restart the backend server

### Step 2: Test Voice Assistant

1. Navigate to: http://localhost:3000/voice-test
2. Click the microphone button to start recording
3. Speak clearly (e.g., "Hello, can you help me with my medication?")
4. Click stop to process
5. View transcript and AI response

### Step 3: Use in Main Application

1. Go to: http://localhost:3000
2. Click "Voice Assistant" in the navigation
3. Use the voice chat interface for conversations

## API Keys Status

| Service | Status | Location | Notes |
|---------|--------|----------|-------|
| Assembly AI | ❌ Not Configured | backend/.env | Required for speech-to-text |
| Gemini AI | ✅ Configured | backend/.env | Working for AI responses |
| Murf AI | ⚠️ Set but untested | backend/.env | May need validation |

## Features

### For Elderly Users
- **Clear Speech Recognition**: Optimized for elderly speech patterns
- **Emergency Detection**: Automatically detects keywords like "help", "emergency", "fall"
- **Simple Interface**: Large buttons, clear visual feedback
- **Slow Response Speed**: Adjustable speech rate for better comprehension

### Technical Features
- **Real-time Transcription**: WebSocket connection for live speech-to-text
- **Multi-format Support**: Handles various audio formats (webm, wav, mp3)
- **Fallback Systems**: Works without all APIs configured
- **Activity Monitoring**: Tracks user interactions for safety

## Testing Endpoints

### REST API Endpoints
- `POST /api/assembly/transcribe` - Process audio file
- `GET /api/assembly/test` - Check Assembly AI configuration
- `GET /api/voice-chat/:userId` - Voice chat history
- `GET /health` - System health check

### WebSocket Endpoint
- `ws://localhost:5000/ws/voice` - Real-time voice transcription

## Test Commands

### Test Assembly AI Configuration
```bash
curl http://localhost:5000/api/assembly/test
```

### Test Health Status
```bash
curl http://localhost:5000/health
```

### Test Voice Transcription (with audio file)
```bash
curl -X POST http://localhost:5000/api/assembly/transcribe \
  -F "audio=@test.webm" \
  -F "userId=test-user"
```

## Troubleshooting

### Issue: "Assembly AI not configured"
**Solution**: Add your Assembly AI API key to backend/.env

### Issue: No AI responses
**Solution**: Check Gemini API key is correctly set in backend/.env

### Issue: Voice recording not working
**Solution**:
1. Ensure HTTPS or localhost
2. Allow microphone permissions
3. Check browser console for errors

### Issue: Backend server not running
**Solution**:
```bash
cd backend
npm install
npm run dev
```

## Architecture

```
User Voice → Browser Mic → MediaRecorder API
    ↓
Audio Blob → Backend /api/assembly/transcribe
    ↓
Assembly AI → Transcription
    ↓
Gemini AI → Response Generation
    ↓
Murf AI/Browser TTS → Voice Output
    ↓
User Hears Response
```

## Environment Variables

Required in `backend/.env`:
```env
# Assembly AI (Speech-to-Text)
ASSEMBLYAI_API_KEY=your_key_here

# Gemini AI (Already configured)
GEMINI_API_KEY=AIzaSyAyVhAu5ZlPSmz21TfCU16iRIlv-6n7z5M

# Murf AI (Text-to-Speech)
MURFAI_API_KEY=ap2_2140e522-b409-42ab-b3bf-872726947b17

# Emergency Keywords
EMERGENCY_KEYWORDS=help,emergency,pain,hurt,fall,fallen
```

## Next Steps

1. **Add Assembly AI Key**: Critical for voice transcription
2. **Test Voice Flow**: Use /voice-test page
3. **Configure Alerts**: Set up emergency contact notifications
4. **Deploy**: Consider deployment to cloud services

## Support

For issues or questions:
- Check browser console for errors
- Review backend logs in terminal
- Test individual components at /voice-test
- Verify all API keys are correctly set

## Links

- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:5000
- **Voice Test**: http://localhost:3000/voice-test
- **Health Check**: http://localhost:5000/health