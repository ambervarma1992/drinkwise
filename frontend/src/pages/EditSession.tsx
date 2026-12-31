import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { drinkCategories } from '../lib/drinks';
import { EditableDrink, OriginalSession, saveSession } from '../lib/editSession';
import { supabase } from '../lib/supabase';
import { formatUnits } from '../lib/weekly';

const inputClass =
  'w-full min-w-0 px-3 py-2 bg-gray-700 rounded-lg text-gray-100 focus:outline-none focus:ring-2 focus:ring-amber-500';

const presets = drinkCategories.flatMap(c => c.drinks);
const pad = (n: number) => String(n).padStart(2, '0');
const toDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function EditSession() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [original, setOriginal] = useState<OriginalSession | null>(null);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [hours, setHours] = useState('');
  const [minutes, setMinutes] = useState('');
  const [drinks, setDrinks] = useState<EditableDrink[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [peakBuzz, setPeakBuzz] = useState(0);
  const [loaded, setLoaded] = useState({ date: '', time: '', hours: '', minutes: '' });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const [s, d] = await Promise.all([
        supabase.from('sessions').select('*').eq('id', id).single(),
        supabase.from('drinks').select('*').eq('session_id', id).order('timestamp', { ascending: true }),
      ]);
      if (s.error || d.error) {
        setError("Couldn't load this session. Go back and try again.");
        return;
      }
      // A session still in progress is changed on its own screen
      if (!s.data.end_time) {
        navigate(`/session/${id}`, { replace: true });
        return;
      }
      const start = new Date(s.data.start_time);
      const total = Math.round((new Date(s.data.end_time).getTime() - start.getTime()) / 60000);
      const fields = {
        date: toDate(start),
        time: toTime(start),
        hours: String(Math.floor(total / 60)),
        minutes: String(total % 60),
      };
      setLoaded(fields);
      setOriginal(s.data);
      setName(s.data.name);
      setDate(fields.date);
      setTime(fields.time);
      setHours(fields.hours);
      setMinutes(fields.minutes);
      setDrinks(d.data.map(x => ({
        id: x.id, drink_name: x.drink_name ?? '', units: String(x.units), buzz_level: x.buzz_level, timestamp: x.timestamp,
      })));
      setPeakBuzz(Math.max(0, ...d.data.map(x => x.buzz_level)));
    }
    load();
  }, [id, navigate]);

  if (!original) {
    return <p className="text-center py-12 text-gray-400" role="status">{error ?? 'Loading session…'}</p>;
  }

  const update = (index: number, changes: Partial<EditableDrink>) =>
    setDrinks(current => current.map((d, i) => (i === index ? { ...d, ...changes } : d)));

  const remove = (index: number) => {
    const drinkId = drinks[index].id;
    if (drinkId) setRemovedIds(ids => [...ids, drinkId]);
    setDrinks(current => current.filter((_, i) => i !== index));
  };

  const add = () => setDrinks(current => {
    const last = current[current.length - 1];
    const preset = presets[1];
    return [...current, last
      ? { ...last, id: null, timestamp: null }
      : { id: null, drink_name: preset.name, units: String(preset.units), buzz_level: peakBuzz, timestamp: null }];
  });

  const total = drinks.reduce((sum, d) => sum + (Number(d.units) || 0), 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!original) return;
    setError(null);

    // Untouched date and time fields keep the exact recorded times
    const startChanged = date !== loaded.date || time !== loaded.time;
    const lengthChanged = hours !== loaded.hours || minutes !== loaded.minutes;
    const oldStart = new Date(original.start_time);
    const oldLength = new Date(original.end_time).getTime() - oldStart.getTime();
    const start = startChanged ? new Date(`${date}T${time}`) : oldStart;
    const length = lengthChanged ? ((Number(hours) || 0) * 60 + (Number(minutes) || 0)) * 60000 : oldLength;
    const end = new Date(start.getTime() + length);

    if (Number.isNaN(start.getTime())) return setError('Enter a date and start time');
    if (lengthChanged && !(length > 0)) return setError('Duration must be longer than 0 minutes');
    if ((startChanged || lengthChanged) && end.getTime() > Date.now()) return setError('The session must have ended already');
    if (!drinks.length) return setError('Keep at least one drink, or delete the whole session in History');
    if (drinks.some(d => !(Number(d.units) >= 0.1 && Number(d.units) <= 99))) {
      return setError('Each drink must be between 0.1 and 99 units');
    }

    setSaving(true);
    try {
      await saveSession(original, { name: name.trim() || 'Session', start, end, drinks, peakBuzz, removedIds });
      navigate('/history');
    } catch (err) {
      console.error('Error saving changes:', err);
      setError("Couldn't save all your changes. Reload this page to see what was saved.");
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="page-title mb-6">Edit session</h1>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="panel grid grid-cols-2 gap-3">
          <label className="col-span-2 text-sm text-gray-400">
            Name
            <input type="text" placeholder="Session" value={name} onChange={e => setName(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm text-gray-400 min-w-0">
            Date
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm text-gray-400 min-w-0">
            Start time
            <input type="time" value={time} onChange={e => setTime(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm text-gray-400">
            Duration (hours)
            <input type="number" min="0" inputMode="numeric" value={hours} onChange={e => setHours(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
          <label className="text-sm text-gray-400">
            Duration (minutes)
            <input type="number" min="0" max="59" inputMode="numeric" value={minutes} onChange={e => setMinutes(e.target.value)} className={`${inputClass} mt-1`} />
          </label>
        </div>

        <ul className="panel divide-y divide-gray-700 !py-1">
          {drinks.map((drink, index) => (
            <li key={drink.id ?? `new-${index}`} className="py-3 space-y-2">
              <select
                aria-label={`Drink ${index + 1} type`}
                value={drink.drink_name}
                onChange={e => {
                  const preset = presets.find(p => p.name === e.target.value);
                  update(index, { drink_name: e.target.value, ...(preset && { units: String(preset.units) }) });
                }}
                className={inputClass}
              >
                {!presets.some(p => p.name === drink.drink_name) && (
                  <option value={drink.drink_name}>{drink.drink_name || 'Standard Drink'}</option>
                )}
                {drinkCategories.map(c => (
                  <optgroup key={c.name} label={c.name}>
                    {c.drinks.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                  </optgroup>
                ))}
              </select>
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm text-gray-400">
                  Units
                  <input type="number" min="0.1" step="any" inputMode="decimal" value={drink.units} onChange={e => update(index, { units: e.target.value })} className={`${inputClass} !w-24`} />
                </label>
                <button type="button" onClick={() => remove(index)} aria-label={`Remove drink ${index + 1}`} className="px-3 py-2 text-sm text-red-300 hover:text-red-200">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>

        <button type="button" onClick={add} className="w-full py-3 border border-dashed border-gray-600 rounded-lg text-gray-300 hover:text-white">
          + Add a drink
        </button>

        <label className="block panel">
          <span className="font-medium">Peak buzz: {peakBuzz}/10</span>
          <input type="range" min="0" max="10" value={peakBuzz} onChange={e => setPeakBuzz(Number(e.target.value))} className="w-full mt-3 accent-amber-500" />
        </label>

        {error && <p role="alert" className="text-red-300 text-sm">{error}</p>}

        <div className="flex gap-3">
          <button type="button" onClick={() => navigate(-1)} className="px-5 py-3 rounded-lg bg-gray-700 hover:bg-gray-600">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary flex-1 py-3 rounded-lg font-semibold disabled:opacity-50">
            {saving ? 'Saving…' : `Save changes (${formatUnits(total)} units)`}
          </button>
        </div>
      </form>
    </div>
  );
}
