import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { AddDrinkModal } from '../components/AddDrinkModal';
import type { Session as SessionType, Drink } from '../lib/supabase';
import { insertDrinks } from '../lib/insertDrinks';
import { sessionStats } from '../lib/sessions';
import { formatDuration, formatTimeElapsed } from '../lib/utils';

export function Session() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<SessionType | null>(null);
  const [drinks, setDrinks] = useState<Drink[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddDrinkModal, setShowAddDrinkModal] = useState(false);

  useEffect(() => {
    loadSessionData();
    const interval = setInterval(loadSessionData, 1000);
    return () => clearInterval(interval);
  }, [id]);

  // Auto-close session after 3 hours of inactivity
  useEffect(() => {
    if (!session?.is_active || drinks.length === 0) return;

    const checkInactivity = () => {
      const lastDrinkTime = new Date(drinks[drinks.length - 1].timestamp);
      const now = new Date();
      const timeSinceLastDrink = now.getTime() - lastDrinkTime.getTime();
      const threeHoursInMs = 3 * 60 * 60 * 1000; // 3 hours in milliseconds

      if (timeSinceLastDrink >= threeHoursInMs) {
        console.log('Session auto-closed due to 3 hours of inactivity');
        handleEndSession();
      }
    };

    // Check every minute for inactivity
    const inactivityInterval = setInterval(checkInactivity, 60000);
    
    return () => clearInterval(inactivityInterval);
  }, [session, drinks, id]);

  async function loadSessionData() {
    if (!id) return;

    const { data: sessionData, error: sessionError } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', id)
      .single();

    if (sessionError || !sessionData) {
      console.error('Error loading session:', sessionError);
      navigate('/dashboard');
      return;
    }

    const { data: drinksData, error: drinksError } = await supabase
      .from('drinks')
      .select('*')
      .eq('session_id', id)
      .order('timestamp', { ascending: true });

    if (drinksError) {
      console.error('Error loading drinks:', drinksError);
      return;
    }

    setSession(sessionData);
    setDrinks(drinksData || []);
    setLoading(false);
  }

  async function handleAddDrink(units: number, buzzLevel: number, drinkName: string) {
    if (!id || !session) {
      console.error('No session found');
      return;
    }

    // Check session state
    const { data: sessionData, error: sessionError } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', id)
      .single();

    if (sessionError || !sessionData) {
      console.error('Error checking session:', sessionError);
      return;
    }

    if (!sessionData.is_active) {
      console.error('Session is not active');
      return;
    }

    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user) {
      console.error('No user found');
      return;
    }

    // Ensure buzz_level is a valid integer between 0 and 10
    const validatedBuzzLevel = Math.min(10, Math.max(0, Math.round(buzzLevel)));
    
    // Ensure units is a valid number greater than 0
    const validatedUnits = Math.max(0.1, Number(units.toFixed(2)));

    const drinkData = {
      session_id: id,
      user_id: userData.user.id,
      units: validatedUnits,
      buzz_level: validatedBuzzLevel,
      timestamp: new Date().toISOString(),
      drink_name: drinkName,
    };

    console.log('Attempting to add drink:', drinkData);

    const { error: insertError } = await insertDrinks([drinkData]);

    if (insertError) {
      console.error('Error adding drink:', insertError);
      return;
    }

    loadSessionData();
  }

  async function handleEndSession() {
    if (!id || !session) return;

    const { error } = await supabase
      .from('sessions')
      .update({
        end_time: new Date().toISOString(),
        is_active: false,
      })
      .eq('id', id);

    if (error) {
      console.error('Error ending session:', error);
      return;
    }

    navigate(`/session/${id}/summary`);
  }

  async function handleResumeSession() {
    if (!id || !session) return;

    const { error } = await supabase
      .from('sessions')
      .update({
        is_active: true,
        end_time: null,
      })
      .eq('id', id);

    if (error) {
      console.error('Error resuming session:', error);
      return;
    }

    // Reload session data to reflect the change
    loadSessionData();
  }

  async function handleStartNewSession() {
    navigate('/dashboard');
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-bold text-gray-200">Session not found</h2>
      </div>
    );
  }

  // Show empty state for closed sessions
  if (!session.is_active) {
    const startTime = new Date(session.start_time);
    const endTime = session.end_time ? new Date(session.end_time) : new Date();
    const duration = (endTime.getTime() - startTime.getTime()) / 1000;
    const totalUnits = drinks.reduce((sum, drink) => sum + drink.units, 0);
    const peakDrinkRate = drinks.length > 0 ? Math.max(...drinks.map((_, i) => {
      const timeDiff = (new Date(drinks[i].timestamp).getTime() - startTime.getTime()) / 1000;
      const hoursSinceStart = Math.max(1, Math.ceil(timeDiff / 3600));
      return drinks.slice(0, i + 1).reduce((sum, d) => sum + d.units, 0) / hoursSinceStart;
    })) : 0;

    const stats = sessionStats(session, drinks);

    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Session Closed</h1>
          <p className="text-gray-400">This session has ended</p>
        </div>

        {/* Session Stats */}
        <div className="bg-gray-800 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Session Summary</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <p className="text-gray-400 text-sm">Session Name</p>
              <p className="text-lg font-semibold">{session.name}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Date</p>
              <p className="text-lg font-semibold">{startTime.toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Time Spent</p>
              <p className="text-lg font-semibold">{formatTimeElapsed(duration)}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Total Units</p>
              <p className="text-lg font-semibold">{totalUnits.toFixed(1)}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Peak Units/Hour</p>
              <p className="text-lg font-semibold">{peakDrinkRate.toFixed(1)}/hr</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Drinks/Hour</p>
              <p className="text-lg font-semibold">{stats.drinksPerHour.toFixed(1)}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Peak Buzz</p>
              <p className="text-lg font-semibold">{stats.peakBuzz}/10</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Start Time</p>
              <p className="text-lg font-semibold">{startTime.toLocaleTimeString()}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">End Time</p>
              <p className="text-lg font-semibold">{endTime.toLocaleTimeString()}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Final Buzz Level</p>
              <p className="text-lg font-semibold">{drinks.length > 0 ? drinks[drinks.length - 1].buzz_level : 0}/10</p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={handleResumeSession}
            className="px-6 py-3 btn-primary rounded-lg font-semibold"
          >
            Resume Session
          </button>
          <button
            onClick={handleStartNewSession}
            className="px-6 py-3 btn-primary rounded-lg font-semibold"
          >
            Start New Session
          </button>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-6 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg font-semibold transition-colors"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  const startTime = new Date(session.start_time);
  const now = new Date();
  const duration = (now.getTime() - startTime.getTime()) / 1000;
  const totalUnits = drinks.reduce((sum, drink) => sum + drink.units, 0);
  const unitsPerHour = totalUnits / Math.max(1, Math.ceil(duration / 3600));
  const stats = sessionStats(session, drinks, now);
  const started = drinks.length > 0;

  const figures = [
    ['Time', started ? formatDuration(duration) : '–'],
    ['Units/hour', started ? unitsPerHour.toFixed(1) : '–'],
    ['Drinks/hour', started ? stats.drinksPerHour.toFixed(1) : '–'],
    ['Drinks', drinks.length],
    ['Buzz now', `${started ? drinks[drinks.length - 1].buzz_level : 0}/10`],
    ['Peak buzz', `${stats.peakBuzz}/10`],
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="w-11 h-11 shrink-0 rounded-lg bg-gray-800 hover:bg-gray-700"
          aria-label="Go back"
        >
          ←
        </button>
        <h1 className="page-title flex-1 min-w-0 truncate">{session.name}</h1>
        <button
          onClick={handleEndSession}
          className="shrink-0 px-4 h-11 rounded-lg text-sm font-semibold border border-red-400 text-red-300 hover:bg-red-500/20"
        >
          End
        </button>
      </div>

      <section className="panel">
        <p className="font-display">
          <span className="text-6xl font-bold tabular-nums">{totalUnits.toFixed(1)}</span>
          <span className="text-xl text-gray-400"> units</span>
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-x-3 gap-y-4">
          {figures.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-gray-400">{label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <button
        onClick={() => setShowAddDrinkModal(true)}
        className="btn-primary w-full py-4 rounded-xl font-semibold text-lg touch-manipulation"
      >
        Add drink
      </button>

      {started ? (
        <ul className="panel !py-1 divide-y divide-gray-700">
          {drinks.map((drink, index) => {
            const time = new Date(drink.timestamp);
            const since = (time.getTime() - startTime.getTime()) / 1000;
            return (
              <li key={drink.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{drink.drink_name || 'Standard Drink'}</p>
                  <p className="text-sm text-gray-400">
                    {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {index > 0 && `, ${formatDuration(since)} in`}
                    {`, buzz ${drink.buzz_level}/10`}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="text-xl font-bold tabular-nums">{drink.units.toFixed(1)}</span>
                  <span className="block text-xs text-gray-400">units</span>
                </p>
              </li>
            );
          }).reverse()}
        </ul>
      ) : (
        <p className="text-center text-gray-400 py-6">No drinks yet. Add your first one.</p>
      )}

      <AddDrinkModal
        isOpen={showAddDrinkModal}
        onClose={() => setShowAddDrinkModal(false)}
        onAddDrink={handleAddDrink}
      />
    </div>
  );
} 