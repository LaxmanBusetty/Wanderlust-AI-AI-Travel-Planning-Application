
import { GoogleGenAI, Type } from "@google/genai";
import { TravelPlan, BookingResult, BookingType, WeatherData } from "./types.ts";

// Initialize AI following strict guidelines: process.env.API_KEY is assumed to be available.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Sanitizes user input to prevent basic prompt injection attempts.
 */
const sanitizeInput = (input: string) => {
  return input.replace(/[<>]/g, "").substring(0, 100).trim();
};

export const generateItinerary = async (destination: string, days: number, budget: string): Promise<TravelPlan> => {
  const cleanDest = sanitizeInput(destination);
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Plan a highly professional ${days}-day ${budget} travel itinerary for ${cleanDest}. 
    Include specific times for activities, local food recommendations, and major sights. 
    Focus on logical travel flow and high-quality experiences.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          destination: { type: Type.STRING },
          duration: { type: Type.NUMBER },
          budget: { type: Type.STRING },
          itinerary: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                day: { type: Type.NUMBER },
                activities: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      time: { type: Type.STRING },
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      type: { type: Type.STRING, enum: ['food', 'sight', 'transport', 'hotel'] },
                      location: { type: Type.STRING }
                    },
                    required: ["time", "title", "description", "type"]
                  }
                }
              },
              required: ["day", "activities"]
            }
          }
        },
        required: ["destination", "duration", "budget", "itinerary"]
      }
    }
  });

  try {
    const text = response.text || "{}";
    return JSON.parse(text) as TravelPlan;
  } catch (e) {
    console.error("Failed to parse itinerary", e);
    throw new Error("The AI architect encountered a parsing error. Please try a different destination.");
  }
};

export const searchBookings = async (type: BookingType, destination: string, origin?: string): Promise<BookingResult[]> => {
  const cleanDest = sanitizeInput(destination);
  let prompt = '';
  
  if (type === 'hotels') {
    prompt = `List 5 highly-rated hotels in ${cleanDest} for budget, mid, and luxury tiers. Include real-world pricing estimates and ratings.`;
  } else if (type === 'flights') {
    const routeText = origin ? `from ${sanitizeInput(origin)} to ${cleanDest}` : `to ${cleanDest}`;
    prompt = `List 5 real-world flight options ${routeText}. Include round-trip prices, duration, and airlines.`;
  } else {
    prompt = `List 5 reputable car rental providers or transit options in ${cleanDest}.`;
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            price: { type: Type.STRING },
            rating: { type: Type.STRING },
            details: { type: Type.STRING },
            url: { type: Type.STRING }
          },
          required: ["title", "subtitle", "price", "details", "url"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    return [];
  }
};

export const chatWithAssistant = async (message: string, context: string) => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Plan Context: ${context}\n\nUser: ${message}`,
    config: {
      tools: [{ googleSearch: {} }],
      systemInstruction: `You are Wanderlust AI Assistant. 
      - Provide helpful, accurate travel advice. 
      - Use plain text only. 
      - DO NOT use bold (**), italics (*), or markdown headers (#). 
      - Be concise and professional.
      - If asked about safety or sensitive topics, provide objective data only.`
    }
  });

  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const urls = groundingChunks
    .filter(chunk => chunk.web)
    .map(chunk => ({ title: chunk.web?.title || 'Source', uri: chunk.web?.uri || '' }));

  return {
    text: response.text || "I'm having trouble processing that request.",
    urls
  };
};

export const fetchRealtimeInfo = async (location: string): Promise<WeatherData> => {
  const cleanLoc = sanitizeInput(location);
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Current weather and AQI for ${cleanLoc}.`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          temp: { type: Type.STRING },
          condition: { type: Type.STRING },
          aqi: { type: Type.NUMBER },
          aqiLabel: { type: Type.STRING }
        },
        required: ["temp", "condition", "aqi", "aqiLabel"]
      }
    }
  });

  try {
    return JSON.parse(response.text || "{}") as WeatherData;
  } catch (e) {
    return { temp: "--", condition: "Unknown", aqi: 0, aqiLabel: "N/A" };
  }
};
