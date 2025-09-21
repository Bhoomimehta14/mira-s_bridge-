// Test script to verify Gemini API connection
const API_KEY = 'AIzaSyAyVhAu5ZlPSmz21TfCU16iRIlv-6n7z5M';

async function testGeminiAPI() {
  console.log('Testing Gemini API connection...\n');

  // Try different model names
  const models = [
    'gemini-1.5-flash-latest',
    'gemini-1.5-flash',
    'gemini-1.5-pro-latest',
    'gemini-pro',
    'gemini-1.0-pro'
  ];

  for (const model of models) {
    console.log(`Testing model: ${model}`);
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: 'Hello'
            }]
          }]
        })
      });

      const data = await response.json();

      if (response.ok) {
        console.log(`✅ SUCCESS with model: ${model}`);
        console.log('Response:', data.candidates?.[0]?.content?.parts?.[0]?.text?.substring(0, 100));
        break;
      } else {
        console.log(`❌ Failed with model: ${model}`);
        console.log('Error:', data.error?.message);
      }
    } catch (error) {
      console.log(`❌ Network error with model: ${model}`);
      console.log('Error:', error.message);
    }
    console.log('---');
  }
}

testGeminiAPI();