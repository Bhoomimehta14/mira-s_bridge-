import React, { useState, useCallback } from 'react';
import LandingPage from '../components/LandingPage';
import HeroSection from '../components/HeroSection';
import FeatureCard from '../components/FeatureCard';
import BottomNav from '../components/BottomNav';
import Footer from '../components/Footer';

export default function Home() {
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState('home');
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [whatsappMessageRead, setWhatsappMessageRead] = useState(false);

  const handleShowToast = useCallback((message) => {
    setToastMessage(message || 'Time for your medicine!');
    setShowToast(true);
  }, []);

  const handleLandingComplete = useCallback(() => {
    console.log('Landing page completed, transitioning to dashboard');
    setShowLanding(false);
  }, []);

  const handleMedicineReminder = useCallback(() => {
    const medicineMessage = "🩺 Please tell me the medicine name and the time you'd like me to remind you.";
    setToastMessage(medicineMessage);
    setShowToast(true);

    // Speak the message aloud
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(medicineMessage);
      utterance.rate = 0.9;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      window.speechSynthesis.speak(utterance);
    }

    // TODO: Trigger microphone to start listening
    console.log('Medicine reminder: Ready to listen for medicine name and time');
  }, []);

  const handleReadWhatsAppMessage = () => {
    console.log('WhatsApp button clicked! Read status:', whatsappMessageRead);
    if (whatsappMessageRead) {
      // If already read, show "No more messages" in chatbot and speak it
      const noMoreMessage = "No more messages to read.";
      setToastMessage(noMoreMessage);
      setShowToast(true);

      // Speak the message aloud
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(noMoreMessage);
        utterance.rate = 0.9;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        window.speechSynthesis.speak(utterance);
      }
    } else {
      // First time clicking - read the demo message
      const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const demoMessage = `📩 WhatsApp message from Mom, sent at ${currentTime}: 'Hi sweetie! Just wanted to check in and see how you're doing today. Remember to take your vitamins and drink plenty of water. Love you! 💕'`;

      setToastMessage(demoMessage);
      setShowToast(true);
      setWhatsappMessageRead(true);

      // Speak the message aloud
      if ('speechSynthesis' in window) {
        const spokenMessage = `WhatsApp message from Mom, sent at ${currentTime}: Hi sweetie! Just wanted to check in and see how you're doing today. Remember to take your vitamins and drink plenty of water. Love you!`;
        const utterance = new SpeechSynthesisUtterance(spokenMessage);
        utterance.rate = 0.9;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        window.speechSynthesis.speak(utterance);
      }
    }
  };

  const features = [
    {
      id: 'whatsapp',
      icon: '💬',
      title: 'Read WhatsApp Messages (Demo)',
      description: "I'll read your WhatsApp messages to you",
      comingSoon: false,
      action: handleReadWhatsAppMessage,
    },
    {
      id: 'video-call',
      icon: '📞',
      title: 'Video Call Family',
      description: 'Easy one-tap calling',
      comingSoon: true,
      action: () => {
        console.log('Video call feature - Coming soon');
        // TODO: Integrate WebRTC for video calls with simplified interface
      },
    },
    {
      id: 'medication',
      icon: '💊',
      title: 'Medication Reminder',
      description: 'Never miss your medicine',
      comingSoon: false,
      action: () => {
        handleMedicineReminder();
      },
    },
    {
      id: 'health',
      icon: '❤️',
      title: 'Health Monitor',
      description: 'Track your wellbeing',
      comingSoon: true,
      action: () => {
        console.log('Health monitor feature - Coming soon');
        // TODO: Integrate health tracking APIs and AI analysis
      },
    },
  ];

  // Show landing page first, then transition to dashboard
  if (showLanding) {
    return <LandingPage onComplete={handleLandingComplete} />;
  }

  return (
    <div className="min-h-screen bg-cream">
      {/* Hero Section with AI Chat */}
      <HeroSection onShowToast={handleShowToast} />

      {/* Main Content based on Active Tab */}
      {activeTab === 'home' && (
        <div className="py-16 px-6 bg-gradient-to-br from-linen via-cream to-parchment">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="font-serif text-4xl md:text-5xl text-charcoal mb-4">
                Quick Actions
              </h2>
              <p className="text-lg text-slate">
                Everything you need, right at your fingertips
              </p>
            </div>

            {/* Feature Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {features.map((feature) => (
                <FeatureCard
                  key={feature.id}
                  icon={feature.icon}
                  title={feature.title}
                  description={feature.description}
                  comingSoon={feature.comingSoon}
                  onClick={feature.action}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Footer */}
      <Footer />

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed bottom-4 right-4 bg-emerald text-white px-6 py-4 rounded-lg shadow-lg z-50 max-w-md">
          <div className="flex items-start space-x-3">
            <span className="text-2xl">💬</span>
            <p className="text-sm">{toastMessage}</p>
            <button
              onClick={() => setShowToast(false)}
              className="ml-4 text-white/80 hover:text-white"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}