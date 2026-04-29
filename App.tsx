
import React, { useState, useEffect, useCallback } from 'react';
import { 
  Compass, 
  Map as MapIcon, 
  MessageSquare, 
  Calendar, 
  User, 
  Search, 
  Sun, 
  Wind, 
  Plane, 
  Hotel, 
  Car,
  ChevronRight,
  Plus,
  Settings as SettingsIcon,
  Send,
  Star,
  ExternalLink,
  ChevronLeft,
  MapPin,
  RefreshCw,
  LogIn,
  Mail,
  Lock,
  Globe,
  UserPlus,
  AlertCircle,
  ShieldAlert,
  Key,
  DatabaseZap,
  Trash2,
  Save,
  Moon,
  Bell,
  Check,
  Smartphone,
  Info,
  ShieldCheck
} from 'lucide-react';
import { AppView, TravelPlan, ChatMessage, WeatherData, BookingType, BookingResult, ProfileSubView, UserProfile, UserPreferences } from './types.ts';
import { generateItinerary, chatWithAssistant, fetchRealtimeInfo, searchBookings } from './geminiService.ts';
import { supabase, isSupabaseConfigured, getUserProfile, updateUserProfile, getUserPreferences, updateUserPreferences } from './supabaseClient.ts';

const App: React.FC = () => {
  // Session & View State
  const [session, setSession] = useState<any>(null);
  const [view, setView] = useState<AppView>(AppView.LOGIN);
  const [profileSubView, setProfileSubView] = useState<ProfileSubView>('main');
  
  // User Data State
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  // Travel State
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<TravelPlan | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState('');
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  
  // UI State
  const [selectedBookingType, setSelectedBookingType] = useState<BookingType | null>(null);
  const [bookingResults, setBookingResults] = useState<BookingResult[]>([]);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Auth State
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Persist Theme
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  // Auth Session Sync
  useEffect(() => {
    if (!supabase) return;

    const initSession = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      setSession(currentSession);
      if (currentSession) {
        setView(AppView.LANDING);
        loadUserData(currentSession.user.id);
      }
    };

    initSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        setView(AppView.LANDING);
        loadUserData(session.user.id);
      } else if (view !== AppView.SIGNUP) {
        setView(AppView.LOGIN);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadUserData = async (userId: string) => {
    try {
      const [{ data: pData }, { data: prData }] = await Promise.all([
        getUserProfile(userId),
        getUserPreferences(userId)
      ]);
      
      if (pData) setProfile(pData);
      else setProfile({ id: userId, username: 'traveler', full_name: 'Traveler' });
      
      if (prData) setPreferences(prData);
      else setPreferences({ preferred_budget: 'mid', interests: [] });
    } catch (err) {
      console.warn("User profile setup required.");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setIsAuthLoading(true);
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setIsAuthLoading(true);
    setAuthError(null);
    try {
      const { error } = await supabase.auth.signUp({ 
        email, 
        password,
        options: { data: { username } }
      });
      if (error) throw error;
      alert("Registration successful! You can now log in.");
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!session || !profile) return;
    setIsSaving(true);
    try {
      const { error } = await updateUserProfile(session.user.id, {
        username: profile.username,
        full_name: profile.full_name
      });
      if (error) throw error;
      setProfileSubView('main');
    } catch (err: any) {
      alert(`Save failed: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePreferences = async () => {
    if (!session || !preferences) return;
    setIsSaving(true);
    try {
      const { error } = await updateUserPreferences(session.user.id, preferences);
      if (error) throw error;
      setProfileSubView('main');
    } catch (err: any) {
      alert(`Preferences failed: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartPlanning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination) return;
    setLoading(true);
    try {
      const plan = await generateItinerary(destination, 3, preferences?.preferred_budget || 'mid');
      setCurrentPlan(plan);
      const info = await fetchRealtimeInfo(destination);
      setWeatherData(info);
      setView(AppView.ITINERARY);
    } catch (err: any) {
      alert(err.message || "Failed to generate itinerary.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!userInput.trim()) return;
    const msg: ChatMessage = { role: 'user', content: userInput, timestamp: Date.now() };
    setChatHistory(p => [...p, msg]);
    const currentInput = userInput;
    setUserInput('');
    try {
      const resp = await chatWithAssistant(currentInput, JSON.stringify(currentPlan));
      setChatHistory(p => [...p, { role: 'model', content: resp.text, timestamp: Date.now(), groundingUrls: resp.urls }]);
    } catch (err) {
      setChatHistory(p => [...p, { role: 'model', content: "I'm having trouble connecting to the AI.", timestamp: Date.now() }]);
    }
  };

  const handleSelectBookingType = async (type: BookingType) => {
    setSelectedBookingType(type);
    setBookingLoading(true);
    try {
      const targetDest = destination || currentPlan?.destination || 'London';
      const results = await searchBookings(type, targetDest, origin);
      setBookingResults(results);
    } catch (err) {
      setBookingResults([]);
    } finally {
      setBookingLoading(false);
    }
  };

  const NavItem = ({ icon: Icon, label, target }: { icon: any, label: string, target: AppView }) => (
    <button 
      onClick={() => {
        setView(target);
        setProfileSubView('main');
      }}
      className={`flex flex-col items-center gap-1 transition-all flex-1 ${view === target ? 'text-blue-600 scale-105' : 'text-slate-400 hover:text-slate-600 dark:text-slate-500'}`}
    >
      <Icon size={22} />
      <span className="text-[9px] font-bold uppercase tracking-wider">{label}</span>
    </button>
  );

  // Entry Check: Show login/signup if no session
  if (!session && (view === AppView.LOGIN || view === AppView.SIGNUP)) {
    return (
      <div className="flex flex-col h-screen max-w-md mx-auto bg-white dark:bg-slate-950 px-8 pt-20">
        <div className="text-center mb-12">
          <div className="bg-blue-600 w-14 h-14 rounded-2xl flex items-center justify-center mx-auto text-white shadow-xl mb-6">
            <Compass size={32} />
          </div>
          <h1 className="text-3xl font-black mb-1">Wanderlust<span className="text-blue-600">AI</span></h1>
          <p className="text-slate-400 text-sm">Your Personalized Travel Assistant</p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 rounded-xl flex gap-3 items-start">
             <ShieldAlert className="text-amber-600 shrink-0" size={18} />
             <div className="space-y-1">
                <p className="text-xs font-bold text-amber-800 dark:text-amber-400 uppercase tracking-tight">Configuration Missing</p>
                <p className="text-[11px] text-amber-700 dark:text-amber-500 leading-tight">SUPABASE_URL and SUPABASE_ANON_KEY must be set in the deployment environment variables or baked into supabaseClient.ts.</p>
             </div>
          </div>
        )}

        <form onSubmit={view === AppView.LOGIN ? handleLogin : handleSignup} className="space-y-4">
          {view === AppView.SIGNUP && (
            <input type="text" placeholder="Username" required value={username} onChange={e => setUsername(e.target.value)} className="w-full h-14 px-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 outline-none" />
          )}
          <input type="email" placeholder="Email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full h-14 px-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 outline-none" />
          <input type="password" placeholder="Password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full h-14 px-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 outline-none" />
          {authError && <div className="flex items-center gap-2 text-red-500 text-xs px-2"><AlertCircle size={14}/> {authError}</div>}
          <button type="submit" disabled={isAuthLoading || !isSupabaseConfigured} className="w-full h-14 bg-blue-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white rounded-2xl font-bold shadow-lg flex items-center justify-center">
            {isAuthLoading ? <RefreshCw className="animate-spin" /> : view === AppView.LOGIN ? "Login" : "Sign Up"}
          </button>
        </form>

        <button onClick={() => setView(view === AppView.LOGIN ? AppView.SIGNUP : AppView.LOGIN)} className="mt-8 text-slate-400 text-sm font-bold uppercase tracking-wider">
          {view === AppView.LOGIN ? "Create an account" : "Back to login"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto relative bg-slate-50 dark:bg-slate-950 overflow-hidden shadow-2xl transition-colors duration-300">
      <div className="h-[env(safe-area-inset-top)] bg-white dark:bg-slate-900 sticky top-0 z-50"></div>
      
      <header className="px-6 py-4 flex items-center justify-between glass-morphism sticky top-0 z-50">
        <div className="flex items-center gap-2">
          {view !== AppView.LANDING && (
             <button onClick={() => setView(AppView.LANDING)} className="p-1 active:scale-90 transition-transform">
                <ChevronLeft size={24} className="text-slate-500" />
             </button>
          )}
          <h1 className="text-xl font-bold tracking-tight">Wanderlust<span className="text-blue-600">AI</span></h1>
        </div>
        <button onClick={() => setView(AppView.PROFILE)} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full active:scale-90 transition-transform">
          <User size={20} className="text-slate-600 dark:text-slate-400" />
        </button>
      </header>

      <main className="flex-1 overflow-y-auto pb-24">
        {view === AppView.LANDING && (
          <div className="px-6 py-8 flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold leading-tight">Where to <span className="text-blue-600">next?</span></h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm">Discover your next adventure with AI.</p>
            </div>

            <form onSubmit={handleStartPlanning} className="space-y-3">
              <div className="relative group">
                <input type="text" placeholder="From: London" value={origin} onChange={e => setOrigin(e.target.value)} className="w-full h-14 pl-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm outline-none focus:ring-2 focus:ring-blue-500/20" />
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              </div>
              <div className="relative group">
                <input type="text" placeholder="To: Tokyo" value={destination} onChange={e => setDestination(e.target.value)} className="w-full h-14 pl-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm outline-none focus:ring-2 focus:ring-blue-500/20" />
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white h-14 rounded-2xl font-bold shadow-lg active:scale-95 transition-all">
                {loading ? "Planning..." : "Plan My Trip"}
              </button>
            </form>

            <section className="space-y-4">
              <h3 className="text-lg font-bold">Trending Destinations</h3>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { name: 'Kyoto', img: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=400&auto=format&fit=crop' },
                  { name: 'Swiss Alps', img: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=400&auto=format&fit=crop' },
                  { name: 'Santorini', img: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?q=80&w=400&auto=format&fit=crop' },
                  { name: 'New York', img: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?q=80&w=400&auto=format&fit=crop' }
                ].map(dest => (
                  <button key={dest.name} onClick={() => setDestination(dest.name)} className="relative h-44 bg-slate-200 dark:bg-slate-800 rounded-3xl overflow-hidden shadow-md active:scale-95 transition-all group">
                    <img src={dest.img} alt={dest.name} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" loading="lazy" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-5">
                      <span className="text-white font-bold text-sm">{dest.name}</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {view === AppView.ITINERARY && currentPlan && (
          <div className="px-6 py-6 space-y-8 animate-in slide-in-from-right duration-500">
             <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">{currentPlan.destination}</h2>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">{currentPlan.duration} Days • {currentPlan.budget} Budget</p>
                </div>
                <button onClick={async () => setWeatherData(await fetchRealtimeInfo(currentPlan.destination))} className="bg-blue-50 dark:bg-blue-900/30 p-2.5 rounded-xl text-blue-600 active:rotate-180 transition-transform">
                  <RefreshCw size={22} />
                </button>
             </div>

             <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-orange-50 dark:bg-orange-900/10 border border-orange-100 dark:border-orange-800 rounded-2xl flex items-center gap-3">
                  <Sun className="text-orange-500" size={24} />
                  <div className="flex-1 overflow-hidden">
                    <div className="text-[9px] text-slate-400 uppercase font-black tracking-widest">Weather</div>
                    <div className="font-bold text-sm truncate">{weatherData ? `${weatherData.condition}, ${weatherData.temp}` : 'Checking...'}</div>
                  </div>
                </div>
                <div className="p-4 bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800 rounded-2xl flex items-center gap-3">
                  <Wind className="text-emerald-500" size={24} />
                  <div className="flex-1 overflow-hidden">
                    <div className="text-[9px] text-slate-400 uppercase font-black tracking-widest">Air Quality</div>
                    <div className="font-bold text-sm truncate">{weatherData ? `${weatherData.aqiLabel}` : 'Checking...'}</div>
                  </div>
                </div>
             </div>

             <div className="space-y-6">
               <h3 className="text-xl font-bold flex items-center gap-2"><Calendar size={20} className="text-blue-600" /> Planned Itinerary</h3>
               {currentPlan.itinerary.map((day) => (
                 <div key={day.day} className="relative pl-6 border-l-2 border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-blue-600 border-4 border-white dark:border-slate-950 shadow-sm"></div>
                    <h4 className="font-bold text-lg">Day {day.day}</h4>
                    {day.activities.map((act, idx) => (
                      <div key={idx} className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex items-start gap-4 active:scale-[0.98] transition-all">
                         <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-blue-600 text-lg">
                           {act.type === 'food' ? '🍴' : act.type === 'sight' ? '🏛️' : act.type === 'transport' ? '🚌' : '🏨'}
                         </div>
                         <div className="flex-1">
                           <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest">{act.time}</span>
                           <h5 className="font-semibold text-sm leading-tight mb-1">{act.title}</h5>
                           <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{act.description}</p>
                         </div>
                      </div>
                    ))}
                 </div>
               ))}
             </div>
          </div>
        )}

        {view === AppView.CHATS && (
           <div className="flex flex-col h-[calc(100vh-180px)] p-6 gap-4">
              <div className="flex-1 overflow-y-auto space-y-4 px-1">
                {chatHistory.length === 0 && (
                  <div className="text-center py-20 opacity-30 space-y-2">
                    <MessageSquare size={48} className="mx-auto" />
                    <p className="text-xs font-bold uppercase tracking-widest">Wanderlust Assistant Active</p>
                  </div>
                )}
                {chatHistory.map((m, i) => (
                  <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`p-4 rounded-2xl max-w-[90%] text-sm ${m.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-tl-none'}`}>
                      {m.content}
                      {m.groundingUrls && m.groundingUrls.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-100/10 flex flex-wrap gap-2">
                          {m.groundingUrls.map((url, uidx) => (
                            <a key={uidx} href={url.uri} target="_blank" className="text-[10px] bg-blue-500/20 text-blue-100 px-2 py-1 rounded-lg">
                              {url.title}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 glass-morphism p-2 rounded-2xl">
                <input type="text" value={userInput} onChange={e => setUserInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()} className="flex-1 h-12 px-4 rounded-xl bg-slate-50 dark:bg-slate-800 outline-none" placeholder="Ask about culture, costs..." />
                <button onClick={handleSendMessage} className="w-12 h-12 bg-blue-600 text-white rounded-xl flex items-center justify-center active:scale-90 transition-transform"><Send size={20} /></button>
              </div>
           </div>
        )}

        {view === AppView.BOOKINGS && (
          <div className="px-6 py-6 space-y-6">
            {!selectedBookingType ? (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold">Book Your Trip</h2>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { type: 'flights', icon: Plane, label: 'Flights', color: 'text-blue-500', bg: 'bg-blue-50' },
                    { type: 'hotels', icon: Hotel, label: 'Hotels', color: 'text-purple-500', bg: 'bg-purple-50' },
                    { type: 'cars', icon: Car, label: 'Cars', color: 'text-orange-500', bg: 'bg-orange-50' }
                  ].map(item => (
                    <button key={item.label} onClick={() => handleSelectBookingType(item.type as BookingType)} className={`${item.bg} dark:bg-slate-900 p-4 rounded-2xl flex flex-col items-center gap-2 border border-transparent shadow-sm active:scale-95 transition-all`}>
                      <item.icon className={item.color} size={28} />
                      <span className="text-[10px] font-bold uppercase tracking-tight">{item.label}</span>
                    </button>
                  ))}
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 flex items-center gap-4">
                   <div className="bg-blue-50 p-3 rounded-2xl text-blue-600"><Info size={20}/></div>
                   <div>
                     <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-1">Travel Tip</p>
                     <p className="text-sm font-medium">Real-time prices fetched using Google Search grounding for accuracy.</p>
                   </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6 animate-in slide-in-from-right duration-300">
                <button onClick={() => setSelectedBookingType(null)} className="flex items-center gap-1 text-blue-600 font-bold mb-4">
                  <ChevronLeft size={20} /> Back
                </button>
                <h2 className="text-xl font-bold capitalize">{selectedBookingType} deals</h2>
                {bookingLoading ? (
                  <div className="py-20 flex flex-col items-center justify-center space-y-4">
                    <div className="w-10 h-10 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
                    <p className="text-slate-500 text-sm">Searching providers...</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {bookingResults.map((item, idx) => (
                      <div key={idx} className="bg-white dark:bg-slate-900 p-5 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800">
                        <div className="flex justify-between items-start mb-2">
                           <div>
                             <h3 className="font-bold text-lg">{item.title}</h3>
                             <p className="text-xs text-slate-500">{item.subtitle}</p>
                           </div>
                           <div className="text-right">
                             <div className="text-blue-600 font-bold">{item.price}</div>
                             {item.rating && <div className="text-[10px] font-bold text-orange-500 flex items-center gap-0.5 justify-end"><Star size={10} fill="currentColor"/> {item.rating}</div>}
                           </div>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">{item.details}</p>
                        <a href={item.url} target="_blank" className="w-full bg-slate-50 dark:bg-slate-800 py-3 rounded-xl flex items-center justify-center gap-2 text-xs font-bold hover:bg-blue-600 hover:text-white transition-colors">
                          View Details <ExternalLink size={14} />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {view === AppView.PROFILE && (
          <div className="flex flex-col h-full animate-in slide-in-from-bottom duration-500">
            {profileSubView === 'main' ? (
              <div className="px-6 py-6 space-y-6">
                <div className="flex items-center gap-5 p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                   <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                     {profile?.username?.charAt(0).toUpperCase() || 'U'}
                   </div>
                   <div>
                     <h2 className="text-xl font-bold">{profile?.full_name || 'Traveler'}</h2>
                     <p className="text-xs text-slate-500">{session?.user?.email}</p>
                   </div>
                </div>

                <div className="space-y-3">
                  {[
                    { id: 'personal', icon: User, label: 'Personal Information', color: 'text-blue-500' },
                    { id: 'preferences', icon: MapIcon, label: 'Travel Preferences', color: 'text-emerald-500' },
                    { id: 'settings', icon: SettingsIcon, label: 'App Settings', color: 'text-slate-500' }
                  ].map(item => (
                    <button 
                      key={item.id} 
                      onClick={() => setProfileSubView(item.id as ProfileSubView)}
                      className="w-full p-5 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-between border border-slate-50 dark:border-slate-800 active:scale-[0.98] transition-all"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-xl bg-slate-50 dark:bg-slate-800 ${item.color}`}>
                          <item.icon size={20} />
                        </div>
                        <span className="font-semibold text-sm">{item.label}</span>
                      </div>
                      <ChevronRight size={18} className="text-slate-300" />
                    </button>
                  ))}
                </div>

                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-3">
                  <button onClick={() => supabase?.auth.signOut()} className="w-full py-4 text-red-500 font-bold bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 active:scale-95 transition-all">Sign Out</button>
                </div>
              </div>
            ) : (
              <div className="px-6 py-6 animate-in slide-in-from-right duration-300">
                <button onClick={() => setProfileSubView('main')} className="flex items-center gap-1 text-blue-600 mb-8 font-bold active:scale-95 transition-all">
                  <ChevronLeft size={20} /> Back to Profile
                </button>

                {profileSubView === 'personal' && (
                  <div className="space-y-5">
                    <h3 className="text-2xl font-black mb-2">My Details</h3>
                    <div className="space-y-4">
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Full Name</label>
                          <input type="text" value={profile?.full_name || ''} onChange={(e) => setProfile(prev => prev ? {...prev, full_name: e.target.value} : null)} className="w-full h-14 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none" />
                       </div>
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Username</label>
                          <input type="text" value={profile?.username || ''} onChange={(e) => setProfile(prev => prev ? {...prev, username: e.target.value} : null)} className="w-full h-14 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none" />
                       </div>
                       <button onClick={handleSaveProfile} disabled={isSaving} className="w-full h-14 bg-blue-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 mt-4 active:scale-95 transition-all">
                         {isSaving ? <RefreshCw className="animate-spin" /> : <><Save size={20} /> Save Details</>}
                       </button>
                    </div>
                  </div>
                )}

                {profileSubView === 'preferences' && (
                  <div className="space-y-6">
                    <h3 className="text-2xl font-black mb-2">Travel Persona</h3>
                    <div className="space-y-6">
                       <div className="space-y-3">
                         <label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Preferred Budget</label>
                         <div className="grid grid-cols-3 gap-2">
                           {(['budget', 'mid', 'luxury'] as const).map(b => (
                             <button key={b} onClick={() => setPreferences(prev => prev ? {...prev, preferred_budget: b} : {preferred_budget: b, interests: []})} className={`py-4 rounded-xl border text-xs font-black uppercase tracking-widest transition-all ${preferences?.preferred_budget === b ? 'bg-blue-600 border-blue-600 text-white shadow-lg' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-400'}`}>
                               {b}
                             </button>
                           ))}
                         </div>
                       </div>
                       <button onClick={handleSavePreferences} disabled={isSaving} className="w-full h-14 bg-emerald-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 mt-4 active:scale-95 transition-all">
                         {isSaving ? <RefreshCw className="animate-spin" /> : <><Save size={20} /> Update Preferences</>}
                       </button>
                    </div>
                  </div>
                )}

                {profileSubView === 'settings' && (
                  <div className="space-y-6">
                    <h3 className="text-2xl font-black mb-2">App Configuration</h3>
                    <div className="bg-white dark:bg-slate-900 rounded-3xl overflow-hidden border border-slate-100 dark:border-slate-800 shadow-sm">
                       <div className="p-5 flex items-center justify-between border-b border-slate-50 dark:border-slate-800">
                          <div className="flex items-center gap-3">
                            <Moon size={20} className="text-slate-400" />
                            <span className="font-semibold text-sm">Dark Theme</span>
                          </div>
                          <button onClick={() => setIsDarkMode(!isDarkMode)} className={`w-12 h-7 rounded-full transition-all relative ${isDarkMode ? 'bg-blue-600' : 'bg-slate-200'}`}>
                            <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all ${isDarkMode ? 'right-1' : 'left-1'}`}></div>
                          </button>
                       </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 h-20 glass-morphism border-t border-slate-200 dark:border-slate-800 px-6 flex items-center justify-between z-50">
        <NavItem icon={Compass} label="Explore" target={AppView.LANDING} />
        <NavItem icon={Calendar} label="Trip" target={AppView.ITINERARY} />
        <NavItem icon={MessageSquare} label="Chat" target={AppView.CHATS} />
        <NavItem icon={Hotel} label="Bookings" target={AppView.BOOKINGS} />
      </nav>

      {loading && (
        <div className="absolute inset-0 z-[100] bg-slate-900/40 backdrop-blur-md flex flex-col items-center justify-center text-white p-8 text-center animate-in fade-in duration-300">
           <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mb-6"></div>
           <h3 className="text-2xl font-bold mb-2">Architecting...</h3>
           <p className="opacity-80 text-sm">Generating your travel plan using Gemini Intelligence.</p>
        </div>
      )}
    </div>
  );
};

export default App;
