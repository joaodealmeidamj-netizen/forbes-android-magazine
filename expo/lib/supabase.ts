// The app's connection to the Starbook Cloud server. The client itself is generated in
// integrations/supabase/client.ts (never edit it): it reads EXPO_PUBLIC_SUPABASE_URL and
// EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY and keeps the session on the phone, encrypted.
export { supabase } from "@/integrations/supabase/client";
