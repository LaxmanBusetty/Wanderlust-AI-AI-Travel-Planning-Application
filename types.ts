
export enum AppView {
  LOGIN = 'LOGIN',
  SIGNUP = 'SIGNUP',
  LANDING = 'LANDING',
  DASHBOARD = 'DASHBOARD',
  CHATS = 'CHATS',
  ITINERARY = 'ITINERARY',
  BOOKINGS = 'BOOKINGS',
  PROFILE = 'PROFILE'
}

export type ProfileSubView = 'main' | 'personal' | 'preferences' | 'settings';

export type BookingType = 'flights' | 'hotels' | 'cars';

export interface BookingResult {
  title: string;
  subtitle: string;
  price: string;
  rating?: string;
  details: string;
  image?: string;
  url: string;
}

export interface WeatherData {
  temp: string;
  condition: string;
  aqi: number;
  aqiLabel: string;
}

export interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  avatar_url?: string;
}

export interface UserPreferences {
  preferred_budget: 'budget' | 'mid' | 'luxury';
  interests: string[];
  dietary?: string;
}

export interface ItineraryDay {
  day: number;
  activities: {
    time: string;
    title: string;
    description: string;
    type: 'food' | 'sight' | 'transport' | 'hotel';
    location?: string;
  }[];
}

export interface TravelPlan {
  destination: string;
  duration: number;
  budget: 'budget' | 'mid' | 'luxury';
  itinerary: ItineraryDay[];
}

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  groundingUrls?: { title: string; uri: string }[];
}
