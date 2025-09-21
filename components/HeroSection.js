import React, { useState, useEffect, useRef } from 'react';

const HeroSection = ({ onShowToast }) => {
  const [chatMessage, setChatMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceResponseEnabled, setVoiceResponseEnabled] = useState(true);

  const recognitionRef = useRef(null);

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // Load voices on component mount
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices(); // This triggers voice loading
      }

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
          setIsListening(true);
          setIsVoiceActive(true);
          setInterimTranscript('');
        };

        recognition.onresult = (event) => {
          let interim = '';
          let final = '';

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              final += transcript;
            } else {
              interim += transcript;
            }
          }

          if (interim) {
            setInterimTranscript(interim);
            setChatMessage(interim);
          }

          if (final) {
            setChatMessage(final);
            setInterimTranscript('');
            // Auto-submit when speech is final
            setTimeout(() => {
              handleChatSubmit(null, final);
            }, 500);
          }
        };

        recognition.onerror = (event) => {
          console.error('Speech recognition error:', event.error);
          setIsListening(false);
          setIsVoiceActive(false);

          if (event.error === 'not-allowed') {
            alert('Please allow microphone access to use voice input');
          }
        };

        recognition.onend = () => {
          setIsListening(false);
          setIsVoiceActive(false);
          setInterimTranscript('');
        };

        recognitionRef.current = recognition;
        setVoiceSupported(true);
      }
    }
  }, []);

  // Auto-scroll chat messages container only (not the whole page)
  useEffect(() => {
    if (chatHistory.length > 0) {
      // Find the chat messages container
      const chatContainer = document.querySelector('.max-h-80.overflow-y-auto');
      if (chatContainer) {
        // Scroll the container to bottom, not the page
        chatContainer.scrollTop = chatContainer.scrollHeight;
      }
    }
  }, [chatHistory]);

  // Speak AI responses
  const speakText = (text) => {
    if (voiceResponseEnabled && 'speechSynthesis' in window) {
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      utterance.pitch = 1.1; // Slightly higher pitch for more feminine sound
      utterance.volume = 1.0;

      // Get available voices and select a female voice
      const setVoice = () => {
        const voices = window.speechSynthesis.getVoices();

        // Priority list of female voice names
        const femaleVoiceNames = [
          'Microsoft Zira Desktop', 'Zira', 'Microsoft Zira', // Windows 10/11
          'Microsoft Hazel Desktop', 'Hazel', // Windows 11
          'Microsoft Aria Online', 'Aria', // Windows Edge
          'Microsoft Eva Mobile', 'Eva', // Windows Mobile
          'Samantha', 'Victoria', 'Karen', 'Moira', 'Tessa', // macOS
          'Google UK English Female', 'Google US English Female', // Chrome
          'Female', 'female', // Generic
          'Fiona', 'Alice', 'Alva', 'Amelie', 'Anna', 'Carmit', 'Damayanti',
          'Ellen', 'Ioana', 'Joana', 'Kanya', 'Laura', 'Lekha', 'Luciana',
          'Mariska', 'Mei-Jia', 'Melina', 'Milena', 'Monica', 'Nora',
          'Paulina', 'Sara', 'Satu', 'Sin-ji', 'Ting-Ting', 'Veena', 'Yelda',
          'Yuna', 'Zosia', 'Zuzana'
        ];

        // Try to find a female voice
        let selectedVoice = null;

        // Log available voices for debugging
        console.log('Available voices:', voices.map(v => v.name));

        // First, try exact matches (case-insensitive)
        for (const name of femaleVoiceNames) {
          selectedVoice = voices.find(voice =>
            voice.name.toLowerCase().includes(name.toLowerCase())
          );
          if (selectedVoice) break;
        }

        // If no exact match, look for keywords
        if (!selectedVoice) {
          selectedVoice = voices.find(voice =>
            voice.name.toLowerCase().includes('female') ||
            voice.name.toLowerCase().includes('woman') ||
            (voice.name.toLowerCase().includes('microsoft') && voice.name.includes('Desktop')) || // Windows voices often have 'Desktop'
            voice.lang.startsWith('en') && voice.name.match(/^[A-Z][a-z]+$/) // Single name voices are often female
          );
        }

        // If still no match, try to avoid obviously male voices
        if (!selectedVoice) {
          selectedVoice = voices.find(voice =>
            voice.lang.startsWith('en') &&
            !voice.name.toLowerCase().includes('male') &&
            !voice.name.toLowerCase().includes('david') &&
            !voice.name.toLowerCase().includes('mark') &&
            !voice.name.toLowerCase().includes('james') &&
            !voice.name.toLowerCase().includes('daniel') &&
            !voice.name.toLowerCase().includes('richard')
          );
        }

        if (selectedVoice) {
          utterance.voice = selectedVoice;
          console.log('Selected voice:', selectedVoice.name);
        }
      };

      // Try to set voice immediately
      setVoice();

      // Also set voice when voices are loaded (for first time)
      if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.addEventListener('voiceschanged', () => {
          setVoice();
        }, { once: true });
      }

      window.speechSynthesis.speak(utterance);
    }
  };

  const handleChatSubmit = async (e, voiceInput = null) => {
    if (e) e.preventDefault();

    const message = voiceInput || chatMessage.trim();
    if (!message || isProcessing) return;

    const userMessage = message;
    setChatMessage('');

    // Add user message to chat history with animation
    setChatHistory(prev => [...prev, { type: 'user', text: userMessage }]);
    setIsProcessing(true);

    try {
      const response = await fetch('/api/gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message: userMessage }),
      });

      const data = await response.json();

      if (response.ok) {
        // Add AI response to chat history
        const aiResponse = data.response || 'I understand. How can I help you?';
        setChatHistory(prev => [...prev, { type: 'ai', text: aiResponse }]);

        // Speak the AI response
        speakText(aiResponse);

        // Handle any actions
        if (data.actions && data.actions.length > 0) {
          data.actions.forEach(action => {
            if (action.type === 'medication_reminder' && onShowToast) {
              onShowToast(action.data.message);
            }
          });
        }
      } else {
        setChatHistory(prev => [...prev, {
          type: 'ai',
          text: 'I\'m having trouble connecting. Please try again.'
        }]);
      }
    } catch (error) {
      console.error('Error:', error);
      setChatHistory(prev => [...prev, {
        type: 'ai',
        text: 'I\'m having trouble connecting. Please check your internet and try again.'
      }]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVoiceClick = () => {
    if (!voiceSupported || !recognitionRef.current) {
      alert('Voice recognition is not supported in your browser. Please use Chrome, Edge, or Safari.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      setIsVoiceActive(false);
    } else {
      try {
        recognitionRef.current.start();
      } catch (error) {
        console.error('Failed to start recognition:', error);
        // Try to restart if already started
        recognitionRef.current.stop();
        setTimeout(() => {
          recognitionRef.current.start();
        }, 100);
      }
    }
  };

  return (
    <div className="relative bg-gradient-to-br from-cream via-linen to-parchment py-10 px-6 overflow-hidden">
      {/* Decorative background pattern */}
      <div className="absolute inset-0 opacity-5">
        <div className="absolute top-0 left-0 w-40 h-40 rounded-full bg-emerald/20 blur-3xl"></div>
        <div className="absolute bottom-0 right-0 w-60 h-60 rounded-full bg-burgundy/20 blur-3xl"></div>
      </div>

      <div className="relative max-w-4xl mx-auto">
        {/* Voice Response Toggle */}
        <div className="text-center mb-4">
          <label className="inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={voiceResponseEnabled}
              onChange={(e) => setVoiceResponseEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="relative w-11 h-6 bg-parchment peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-emerald/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald"></div>
            <span className="ml-3 text-sm font-medium text-gray-700">
              {voiceResponseEnabled ? '🔊 Voice Response On' : '🔇 Voice Response Off'}
            </span>
          </label>
        </div>

        {/* Mimi's warm greeting */}
        <div className="text-center mb-8">
          <h1 className="font-rounded text-5xl md:text-6xl text-gray-800 mb-3 drop-shadow-sm">
            Hello, Sunshine! ☀️
          </h1>
          <p className="font-sans text-lg text-gray-700">
            I'm Mimi, your friendly helper. How may I assist you today?
          </p>
        </div>

        {/* Voice Input Section - More prominent */}
        <div className="text-center mb-8">
          <button
            onClick={handleVoiceClick}
            className={`
              relative inline-flex items-center justify-center
              w-28 h-28 md:w-32 md:h-32
              bg-gradient-to-br from-emerald to-forest
              rounded-full shadow-xl
              transform transition-all duration-300
              hover:scale-110 hover:shadow-2xl
              ${isVoiceActive ? 'animate-pulse scale-110 ring-4 ring-rose/50' : ''}
            `}
            aria-label="Press to speak"
          >
            {/* Glow effect */}
            <div className="absolute inset-0 rounded-full bg-emerald/30 blur-xl animate-pulse"></div>

            {/* Microphone icon */}
            <svg
              className={`w-12 h-12 md:w-14 md:h-14 z-10 ${
                isVoiceActive ? 'text-parchment' : 'text-ivory'
              }`}
              fill="currentColor"
              viewBox="0 0 24 24"
              style={{
                filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))'
              }}
            >
              <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
              <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
            </svg>
          </button>
          <p className="mt-4 text-gray-700 font-rounded text-sm">
            {isListening ? '🎤 Listening...' : 'Tap to speak or type below'}
          </p>
          {interimTranscript && (
            <p className="mt-2 text-bronze font-medium animate-pulse">
              "{interimTranscript}"
            </p>
          )}
        </div>

        {/* Chat History - Warm and friendly */}
        {chatHistory.length > 0 && (
          <div className="mb-6 max-h-80 overflow-y-auto bg-navy/80 backdrop-blur-sm rounded-2xl shadow-lg p-6 space-y-4 border border-bronze/40">
            {chatHistory.map((msg, index) => (
              <div
                key={index}
                className={`animate-fade-in ${
                  msg.type === 'user' ? 'text-right' : 'text-left'
                }`}
              >
                <div
                  className={`
                    inline-block px-5 py-3 rounded-2xl max-w-[75%]
                    ${msg.type === 'user'
                      ? 'bg-gradient-to-r from-emerald to-forest text-white shadow-md'
                      : 'bg-white text-gray-800 shadow-md border border-bronze/30'
                    }
                  `}
                >
                  <p className="text-sm font-medium mb-1 opacity-80">
                    {msg.type === 'user' ? '💬 You' : '💝 Mimi'}
                  </p>
                  <p className="font-sans">{msg.text}</p>
                </div>
              </div>
            ))}
            {isProcessing && (
              <div className="text-left animate-pulse">
                <div className="inline-block px-5 py-3 rounded-2xl bg-navy/80 shadow-md">
                  <div className="flex space-x-2">
                    <span className="w-2 h-2 bg-cream rounded-full animate-bounce"></span>
                    <span className="w-2 h-2 bg-cream rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 bg-cream rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Chat Input - Warm and approachable */}
        <form onSubmit={handleChatSubmit} className="relative">
          <div className="relative group">
            {/* Input glow effect on focus */}
            <div className="absolute -inset-1 bg-gradient-to-r from-emerald/30 to-forest/30 rounded-full blur-lg opacity-0 group-focus-within:opacity-100 transition-opacity duration-300"></div>

            <input
              type="text"
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              placeholder={isListening ? "Listening..." : "Type your message here, dear..."}
              disabled={isProcessing || isListening}
              style={{ color: 'white' }}
              className="
                relative w-full px-7 py-5 pr-16
                text-lg font-sans
                bg-navy/80 backdrop-blur-sm
                rounded-full shadow-lg
                border-2 border-bronze/40
                focus:border-gold focus:outline-none
                placeholder-ivory/50
                transition-all duration-300
                disabled:opacity-50
              "
            />

            {/* Send button */}
            <button
              type="submit"
              disabled={isProcessing || !chatMessage.trim()}
              className="
                absolute right-3 top-1/2 transform -translate-y-1/2
                w-12 h-12 rounded-full
                bg-gradient-to-r from-bronze to-gold
                text-white shadow-lg
                flex items-center justify-center
                transition-all duration-300
                hover:scale-110 hover:shadow-xl
                disabled:opacity-50 disabled:hover:scale-100
              "
              aria-label="Send message"
            >
              <svg className="w-6 h-6 text-ivory" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

export default HeroSection;