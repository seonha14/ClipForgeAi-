/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = !!(supabaseUrl && supabaseAnonKey && supabaseUrl.startsWith('http'));

if (!supabaseConfigured) {
  // Silent fallback for demo purposes
}

// Fallback to avoid breaking the build on first load
const validUrl = supabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co';
const validKey = supabaseConfigured ? supabaseAnonKey : 'placeholder';

export const supabase = createClient(validUrl, validKey);
