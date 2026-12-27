import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { drinkCategories } from '../lib/drinks';
import {
  BacklogItem,
  CUSTOM_DRINK,
  presetValues,
  spreadTimestamps,
  unitsPerServing,
} from '../lib/backlog';

const inputClass =
  'w-full px-3 py-2 bg-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500';

const firstDrink = drinkCategories[0].drinks[1].name;

const newItem = (key: number): BacklogItem => ({
  key,
  drinkName: firstDrink,
  ...presetValues(firstDrink),
  quantity: '1',
});

// yyyy-mm-dd in local time, as used by <input type="date">
const toDateInput = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function Backlog() {
  const navigate = useNavigate();
  const yesterday = toDateInput(new Date(Date.now() - 24 * 60 * 60 * 1000));

  const [name, setName] = useState('Past session');
  const [date, setDate] = useState(yesterday);
  const [time, setTime] = useState('20:00');
  const [hours, setHours] = useState('2');
  const [minutes, setMinutes] = useState('0');
  const [buzzLevel, setBuzzLevel] = useState(0);
  const [items, setItems] = useState<BacklogItem[]>([newItem(0)]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalUnits = items.reduce(
    (sum, item) => sum + unitsPerServing(item) * (Number(item.quantity) || 0),
    0
  );

  const updateItem = (key: number, changes: Partial<BacklogItem>) =>
    setItems(current => current.map(i => (i.key === key ? { ...i, ...changes } : i)));

  const addItem = () =>
    setItems(current => [...current, newItem(Math.max(...current.map(i => i.key)) + 1)]);

  const removeItem = (key: number) =>
    setItems(current => current.filter(i => i.key !== key));

  function validate(start: Date, durationMinutes: number): string | null {
    if (Number.isNaN(start.getTime())) return 'Enter a date and start time';
    if (!(durationMinutes > 0)) return 'Duration must be longer than 0 minutes';
    if (durationMinutes > 24 * 60) return 'Duration cannot be more than 24 hours';
    if (start.getTime() + durationMinutes * 60000 > Date.now()) {
      return 'The session must have ended already';
    }
    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
        return 'Quantity must be a whole number from 1 to 50';
      }
      const units = unitsPerServing(item);
      if (units < 0.1 || units > 99) {
        return 'Check volume and ABV: each drink must be between 0.1 and 99 units';
      }
    }
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const start = new Date(`${date}T${time}`);
    const durationMinutes = (Number(hours) || 0) * 60 + (Number(minutes) || 0);
    const problem = validate(start, durationMinutes);
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/');
        return;
      }

      const { data: session, error: sessionError } = await supabase
        .from('sessions')
        .insert([{
          user_id: user.id,
          name: name.trim() || 'Past session',
          start_time: start.toISOString(),
          end_time: new Date(start.getTime() + durationMinutes * 60000).toISOString(),
          is_active: false,
        }])
        .select()
        .single();

      if (sessionError) throw sessionError;

      const servings = items.flatMap(item =>
        Array.from({ length: Number(item.quantity) }, () => item)
      );
      const timestamps = spreadTimestamps(start, durationMinutes, servings.length);

      const { error: drinksError } = await supabase.from('drinks').insert(
        servings.map((item, i) => ({
          session_id: session.id,
          user_id: user.id,
          drink_name:
            item.drinkName === CUSTOM_DRINK
              ? `${CUSTOM_DRINK} (${item.volumeMl}ml, ${item.abv}%)`
              : item.drinkName,
          units: unitsPerServing(item),
          buzz_level: buzzLevel,
          timestamp: timestamps[i],
        }))
      );

      if (drinksError) {
        // Don't leave an empty session behind
        await supabase.from('sessions').delete().eq('id', session.id);
        throw drinksError;
      }

      navigate(`/session/${session.id}/summary`);
    } catch (err) {
      console.error('Error saving past drinks:', err);
      setError('Could not save. Please try again.');
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-center mb-2">Log Past Drinks</h1>
      <p className="text-gray-300 text-center mb-8">
        Add a night you didn't track live. It counts towards your history and stats.
      </p>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <div className="bg-gray-800 rounded-lg p-4 grid grid-cols-2 gap-4">
          <label className="col-span-2 text-sm text-gray-400">
            Name
            <input type="text" value={name} onChange={e => setName(e.target.value)} className={`${inputClass} mt-1 text-white`} />
          </label>
          <label className="text-sm text-gray-400">
            Date
            <input type="date" value={date} max={toDateInput(new Date())} onChange={e => setDate(e.target.value)} className={`${inputClass} mt-1 text-white`} />
          </label>
          <label className="text-sm text-gray-400">
            Start time
            <input type="time" value={time} onChange={e => setTime(e.target.value)} className={`${inputClass} mt-1 text-white`} />
          </label>
          <label className="text-sm text-gray-400">
            Duration (hours)
            <input type="number" min="0" max="24" value={hours} onChange={e => setHours(e.target.value)} className={`${inputClass} mt-1 text-white`} />
          </label>
          <label className="text-sm text-gray-400">
            Duration (minutes)
            <input type="number" min="0" max="59" value={minutes} onChange={e => setMinutes(e.target.value)} className={`${inputClass} mt-1 text-white`} />
          </label>
        </div>

        {items.map((item, index) => (
          <div key={item.key} className="bg-gray-800 rounded-lg p-4 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold">Drink {index + 1}</h2>
              {items.length > 1 && (
                <button type="button" onClick={() => removeItem(item.key)} className="text-red-400 text-sm hover:text-red-300">
                  Remove
                </button>
              )}
            </div>
            <label className="block text-sm text-gray-400">
              Drink type
              <select
                value={item.drinkName}
                onChange={e => updateItem(item.key, { drinkName: e.target.value, ...presetValues(e.target.value) })}
                className={`${inputClass} mt-1 text-white`}
              >
                {drinkCategories.map(category => (
                  <optgroup key={category.name} label={category.name}>
                    {category.drinks.map(drink => (
                      <option key={drink.name} value={drink.name}>{drink.name}</option>
                    ))}
                  </optgroup>
                ))}
                <option value={CUSTOM_DRINK}>{CUSTOM_DRINK}</option>
              </select>
            </label>
            <div className="grid grid-cols-3 gap-3">
              <label className="text-sm text-gray-400">
                Volume (ml)
                <input type="number" min="1" step="any" value={item.volumeMl} onChange={e => updateItem(item.key, { volumeMl: e.target.value })} className={`${inputClass} mt-1 text-white`} />
              </label>
              <label className="text-sm text-gray-400">
                ABV (%)
                <input type="number" min="0" max="100" step="any" value={item.abv} onChange={e => updateItem(item.key, { abv: e.target.value })} className={`${inputClass} mt-1 text-white`} />
              </label>
              <label className="text-sm text-gray-400">
                Quantity
                <input type="number" min="1" max="50" value={item.quantity} onChange={e => updateItem(item.key, { quantity: e.target.value })} className={`${inputClass} mt-1 text-white`} />
              </label>
            </div>
            <p className="text-xs text-gray-400">{unitsPerServing(item).toFixed(1)} units each</p>
          </div>
        ))}

        <button type="button" onClick={addItem} className="w-full py-3 border border-dashed border-gray-600 rounded-lg text-gray-300 hover:text-white">
          + Add another drink
        </button>

        <label className="block bg-gray-800 rounded-lg p-4">
          <span className="font-medium">Buzz level: {buzzLevel}/10</span>
          <input type="range" min="0" max="10" value={buzzLevel} onChange={e => setBuzzLevel(Number(e.target.value))} className="w-full mt-3" />
        </label>

        {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}

        <button type="submit" disabled={saving} className="w-full py-3 bg-gradient-to-r from-blue-400 to-purple-500 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50">
          {saving ? 'Saving...' : `Save (${totalUnits.toFixed(1)} units)`}
        </button>
      </form>
    </div>
  );
}
