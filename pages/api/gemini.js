// Backend API route to securely handle Gemini AI requests
// This keeps your API key safe on the server side

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ message: 'Message is required' });
  }

  try {
    // Updated Gemini API endpoint with correct model name
    const API_KEY = process.env.GEMINI_API_KEY;
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${API_KEY}`;

    console.log('Calling Gemini API with message:', message);

    // Mimi's gentle personality prompt
    const mimiPrompt = `You are Mimi, a warm and gentle virtual assistant for elderly users.
    Please respond with:
    - Simple, clear language without technical terms
    - A warm, patient, and reassuring tone
    - Short, easy-to-understand sentences
    - Kindness and empathy in every response

    User's message: ${message}

    Mimi's gentle response:`;

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: mimiPrompt
          }]
        }],
        generationConfig: {
          temperature: 0.8,  // Slightly warmer for more natural responses
          maxOutputTokens: 300,  // Shorter responses for clarity
        }
      })
    });

    const data = await response.json();
    console.log('Gemini API response status:', response.status);

    if (!response.ok) {
      console.error('Gemini API error:', data);
      throw new Error(data.error?.message || 'Failed to get response from Gemini');
    }

    // Extract the text from Gemini's response
    const aiResponse = data.candidates?.[0]?.content?.parts?.[0]?.text ||
                      'I couldn\'t process that request. Please try again.';

    // Check for medication reminder keyword
    const actions = [];
    if (message.toLowerCase().includes('medicine') || message.toLowerCase().includes('medication')) {
      actions.push({ type: 'medication_reminder', data: { message: 'Time for your medicine!' } });
    }

    res.status(200).json({
      response: aiResponse,
      actions: actions
    });

  } catch (error) {
    console.error('Error in Gemini API handler:', error);
    res.status(500).json({
      message: 'Error processing your request',
      error: error.message
    });
  }
}