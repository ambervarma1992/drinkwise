import { supabase } from './supabase';

export interface NewDrink {
  session_id: string;
  user_id: string;
  units: number;
  buzz_level: number;
  timestamp: string;
  drink_name: string;
}

// Saves drinks with their names. A database that doesn't have the drink_name
// column yet (see add_drink_name_column.sql) still gets the drinks.
export async function insertDrinks(drinks: NewDrink[]) {
  const { error } = await supabase.from('drinks').insert(drinks);
  if (error?.code !== 'PGRST204' && error?.code !== '42703') return { error };

  return supabase.from('drinks').insert(drinks.map(({ drink_name, ...rest }) => rest));
}
