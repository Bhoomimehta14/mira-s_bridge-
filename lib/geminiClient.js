// Client-side function to interact with the Gemini API route

export async function sendMessageToGemini(message, context = 'elderly_assistant') {
  try {
    const response = await fetch('/api/gemini', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message, context }),
    });

    if (!response.ok) {
      throw new Error('Failed to get AI response');
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error sending message to Gemini:', error);
    throw error;
  }
}