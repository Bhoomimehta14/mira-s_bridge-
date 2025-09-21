# Grandma's Bridge Voice Diagnostics Guide

## 🎯 Overview

The Voice Diagnostics page provides comprehensive testing of all voice features in Grandma's Bridge, specifically designed for elderly users with clear visual feedback and simple controls.

## 🔗 Access

**Direct Link**: http://localhost:3000/voice-diagnostics

**From Homepage**:
1. Visit http://localhost:3000
2. Wait for/skip landing page
3. Click "🔧 Voice Diagnostics" card

## 🧪 What Gets Tested

### 🛡️ System Health Status
- **Microphone Access**: Permission status and device detection
- **Voice Recognition**: Browser speech-to-text support
- **Audio Devices**: Available microphones and speakers

### 🎤 Voice Input Tests
- **Speech Recognition**: Real-time speech-to-text conversion
- **Microphone Volume**: Live audio level monitoring
- **Device Selection**: Test different microphones
- **Permission Management**: Request and verify access

### 🔊 Audio Output Tests
- **Text-to-Speech**: AI voice response testing
- **Voice Quality**: Elderly-optimized speech settings
- **Volume Control**: Audio output verification

### 🌐 Backend Integration
- **API Connectivity**: Backend speech service status
- **Provider Status**: Available speech-to-text providers
- **Fallback Systems**: Browser vs server-based processing

## 🎯 Key Features

### 👁️ Visual Feedback
- **Color-coded Status**: Green (working), Yellow (warning), Red (error)
- **Real-time Indicators**: Live volume meters and recording status
- **Large Buttons**: Elderly-friendly interface design
- **Clear Messages**: Simple, easy-to-understand feedback

### 🔧 Comprehensive Testing
- **Permission Checks**: Automatic microphone permission verification
- **Device Scanning**: Detect all available audio input devices
- **Volume Testing**: 5-second microphone sensitivity test
- **Speech Testing**: Text-to-speech with elderly-optimized settings
- **Backend Testing**: Verify connection to speech processing servers

### 📊 Diagnostic Results
- **Timestamped Logs**: Detailed test results with timestamps
- **Categorized Feedback**: Success, warning, error, and info messages
- **Scrollable History**: Up to 20 recent test results
- **Clear Button**: Reset all test results

## 🚀 How to Use

### Step 1: System Check
1. Open http://localhost:3000/voice-diagnostics
2. Review the "System Health Status" panel
3. Look for green checkmarks on all three status indicators
4. If any are red/yellow, follow the prompts to fix them

### Step 2: Grant Permissions
1. If microphone access shows "unknown" or "denied"
2. Click "Request Permission" button
3. Allow microphone access when browser prompts
4. Verify status changes to "granted" (green checkmark)

### Step 3: Test Voice Input
1. Select your preferred microphone (if multiple available)
2. Click "Test Volume" to check microphone sensitivity
3. Speak normally and watch the volume meter
4. Click the large microphone button (🎤)
5. Say clearly: "Hello Grandma Bridge"
6. Verify your words appear in the transcript box

### Step 4: Test Voice Output
1. Click "Test Speech" button
2. Listen to the AI voice introduction
3. Verify audio is clear and at comfortable speed
4. Note the voice type used (should prefer female voices)

### Step 5: Backend Testing
1. Click "Test Backend API"
2. Verify connection to speech processing server
3. Check available speech-to-text providers
4. Confirm fallback systems are working

## 🎨 Interface Elements

### Status Indicators
- 🟢 **Green Circle**: Feature working perfectly
- 🟡 **Yellow Triangle**: Warning or needs attention
- 🔴 **Red X**: Error or not working
- 🔵 **Blue Circle**: Information or in progress

### Button Colors
- **Purple Gradient**: Primary action buttons
- **Red**: Recording/stop actions
- **Blue/Teal**: Secondary actions
- **Gray**: Disabled or unavailable

### Test Results
- ✅ **Success**: Green checkmark - feature working
- ⚠️ **Warning**: Yellow triangle - attention needed
- ❌ **Error**: Red X - feature not working
- ℹ️ **Info**: Blue circle - informational message

## 🔍 Troubleshooting

### Microphone Permission Denied
- **Problem**: Red X on microphone access
- **Solution**: Click "Request Permission" and allow access
- **Note**: Must use HTTPS or localhost

### No Audio Devices Found
- **Problem**: 0 devices shown
- **Solution**:
  1. Check physical microphone connection
  2. Verify device is working in other apps
  3. Try clicking "Scan Devices"

### Voice Recognition Not Supported
- **Problem**: Red X on voice recognition
- **Solutions**:
  - Use Chrome, Edge, or Safari (recommended)
  - Firefox has limited support
  - Update your browser to latest version

### Backend API Not Available
- **Problem**: Backend test fails
- **Solution**:
  1. Verify backend server is running at localhost:5000
  2. Check if API endpoints are accessible
  3. Browser speech recognition will still work as fallback

### Poor Audio Quality
- **Problem**: Distorted or unclear audio
- **Solutions**:
  1. Test different microphones
  2. Adjust volume levels
  3. Check for background noise
  4. Use headset microphone for better quality

## 📱 Browser Compatibility

| Browser | Voice Input | Voice Output | Recommended |
|---------|-------------|--------------|-------------|
| **Chrome** | ✅ Full | ✅ Full | ⭐⭐⭐ |
| **Edge** | ✅ Full | ✅ Full | ⭐⭐⭐ |
| **Safari** | ✅ Full | ✅ Full | ⭐⭐⭐ |
| **Firefox** | ❌ Limited | ✅ Yes | ⭐ |

## 🎯 Success Criteria

A fully working voice system should show:
- ✅ Microphone permission granted
- ✅ Voice recognition supported
- ✅ At least 1 audio device found
- ✅ Volume test shows activity when speaking
- ✅ Speech recognition converts words correctly
- ✅ Text-to-speech plays audio clearly
- ✅ Backend API responds (optional)

## 🆘 Getting Help

If tests are failing:
1. **Check Browser**: Use Chrome, Edge, or Safari
2. **Check Permissions**: Ensure microphone access is allowed
3. **Check Hardware**: Verify microphone is connected and working
4. **Check Network**: Ensure localhost:5000 backend is running
5. **Clear Cache**: Refresh page or clear browser cache

## 🎉 Next Steps

Once diagnostics pass:
1. **Use Voice Chat**: Go to http://localhost:3000/chat
2. **Try Voice Assistant**: Click microphone button in chat
3. **Set Reminders**: Use voice to set medication reminders
4. **Enjoy Features**: Full voice interaction with Grandma's Bridge

The voice diagnostics ensure your elderly care system is working perfectly for voice-based interactions!