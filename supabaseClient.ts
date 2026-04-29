
import { createClient } from '@supabase/supabase-js';

/**
 * PRODUCTION-READY SUPABASE CONFIGURATION
 * These keys are now baked in for your specific project.
 */
const SUPABASE_URL = 'https://sxcrwvsryoyuczqnanlk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN4Y3J3dnNyeW95dWN6cW5hbmxrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc5OTQzNTksImV4cCI6MjA4MzU3MDM1OX0.e8NDClOcH6oE5R2qGjjX1_bwEfmkecqMWA5DXZLCJlg';

// A simple regex or check to ensure we have something resembling a valid URL before calling createClient.
export const isSupabaseConfigured = 
  typeof SUPABASE_URL === 'string' && 
  SUPABASE_URL.startsWith('https://') && 
  typeof SUPABASE_ANON_KEY === 'string' && 
  SUPABASE_ANON_KEY.length > 0;

/**
 * Singleton instance of the Supabase client.
 * We only create the client if we have the required URL and Key to avoid crashes.
 */
export const supabase = isSupabaseConfigured 
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) 
  : null;

/**
 * Profiles Helpers
 */
export const getUserProfile = async (userId: string) => {
  if (!supabase) return { data: null, error: new Error("Supabase not configured") };
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
  return { data, error };
};

export const updateUserProfile = async (userId: string, updates: any) => {
  if (!supabase) return { data: null, error: new Error("Supabase not configured") };
  const { data, error } = await supabase.from('profiles').upsert({ id: userId, ...updates, updated_at: new Date() });
  return { data, error };
};

/**
 * Preferences Helpers
 */
export const getUserPreferences = async (userId: string) => {
  if (!supabase) return { data: null, error: new Error("Supabase not configured") };
  const { data, error } = await supabase.from('preferences').select('*').eq('user_id', userId).single();
  return { data, error };
};

export const updateUserPreferences = async (userId: string, updates: any) => {
  if (!supabase) return { data: null, error: new Error("Supabase not configured") };
  const { data, error } = await supabase.from('preferences').upsert({ user_id: userId, ...updates, updated_at: new Date() });
  return { data, error };
};
