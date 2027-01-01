import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { Session } from '@supabase/supabase-js';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { History } from './pages/History';
import { Backlog } from './pages/Backlog';
import { Stats } from './pages/Stats';
import { EditSession } from './pages/EditSession';
import { Session as SessionPage } from './pages/Session';
import { SessionSummary } from './pages/SessionSummary';
import { Navigation } from './components/Navigation';
import { useAutoClose } from './lib/useAutoClose';

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const idleChecked = useAutoClose(session?.user.id);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading || !idleChecked) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="animate-spin h-8 w-8 border-t-2 border-b-2 border-amber-500 rounded-full"></div>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen text-gray-100">
        {session && <Navigation />}
        <div className="container mx-auto px-4 pt-6 pb-24 sm:pb-8">
          <Routes>
            <Route
              path="/"
              element={
                !session ? (
                  <Login />
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              }
            />
            <Route
              path="/dashboard"
              element={
                session ? (
                  <Dashboard />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/session/:id/edit"
              element={session ? <EditSession /> : <Navigate to="/" replace />}
            />
            <Route
              path="/stats"
              element={session ? <Stats /> : <Navigate to="/" replace />}
            />
            <Route
              path="/history"
              element={
                session ? (
                  <History />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/backlog"
              element={
                session ? (
                  <Backlog />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/session/:id"
              element={
                session ? (
                  <SessionPage />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/session/:id/summary"
              element={
                session ? (
                  <SessionSummary />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App; 