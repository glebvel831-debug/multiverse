import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const db = url && key ? createClient(url, key) : null;
export async function game(action:string, body:object = {}): Promise<any> {
  const { data, error } = await db!.functions.invoke('game',{ body:{ action, ...body } });
  if (error || data.error) throw new Error(data?.error ?? error.message);
  return data;
}
