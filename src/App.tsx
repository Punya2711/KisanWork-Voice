/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { VoiceAssistant } from './components/VoiceAssistant';
import { equipmentData as initialEquipmentData } from './data/equipment';
import { Star, Tractor, Wheat, Info, LogIn, LogOut, Globe, Shield, Zap, MessageSquare, Calendar, CheckCircle, XCircle, List, Moon, Sun } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { useState, useEffect } from 'react';
import { auth, signOut, onAuthStateChanged, db, collection, getDocs, addDoc, handleFirestoreError, OperationType, onSnapshot, query, where, GoogleAuthProvider, signInWithPopup } from './firebase';
import { translations, Language } from './data/translations';

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [user, setUser] = useState<any>(null);
  const [equipment, setEquipment] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'landing' | 'dashboard' | 'find' | 'list' | 'bookings' | 'book'>('landing');
  const [selectedEquipment, setSelectedEquipment] = useState<any | null>(null);
  const [displayMode, setDisplayMode] = useState<'list' | 'map'>('map');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const t = translations[lang];

  useEffect(() => {
    if (user && view === 'landing') {
      setView('dashboard');
    } else if (!user && view !== 'landing') {
      setView('landing');
    }
  }, [user, view]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const fetchEquipment = async () => {
      const path = 'equipment';
      try {
        setLoading(true);
        setError(null);
        const querySnapshot = await getDocs(collection(db, path));
        
        if (querySnapshot.empty) {
          console.log("Firestore equipment is empty. Using local data.");
          setEquipment(initialEquipmentData);
          
          // Only attempt to seed if the user is an admin
          if (user?.email === "punyahsp27@gmail.com") {
            console.log("Admin detected. Seeding Firestore...");
            for (const item of initialEquipmentData) {
              try {
                const { id, ...rest } = item;
                await addDoc(collection(db, path), { ...rest, availability: 'Available' });
              } catch (e) {
                console.error("Failed to seed item:", item.name, e);
              }
            }
          }
        } else {
          setEquipment(querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as any)));
        }
      } catch (err) {
        console.error("Error fetching equipment from Firestore:", err);
        // Fallback to local data so the user always sees something
        setEquipment(initialEquipmentData);
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (e) {}
      } finally {
        setLoading(false);
      }
    };
    fetchEquipment();
  }, [user]); // Re-run when user changes to check admin status for seeding

  useEffect(() => {
    if (!user) {
      setBookings([]);
      return;
    }
    const q = query(collection(db, 'bookings'), where('userEmail', '==', user.email));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setBookings(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => {
      console.error("Error fetching bookings:", err);
    });
    return () => unsubscribe();
  }, [user]);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setView('landing');
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const seedData = async () => {
    try {
      setLoading(true);
      for (const item of initialEquipmentData) {
        const { id, ...rest } = item;
        await addDoc(collection(db, 'equipment'), { ...rest, availability: 'Available' });
      }
      const querySnapshot = await getDocs(collection(db, 'equipment'));
      setEquipment(querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as any)));
    } catch (err) {
      console.error("Seeding failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleBooking = async (details: any) => {
    if (!user) {
      handleLogin();
      return;
    }
    try {
      await addDoc(collection(db, 'bookings'), {
        ...details,
        userId: user.uid,
        userEmail: user.email,
        status: 'Confirmed',
        createdAt: new Date().toISOString()
      });
      setView('bookings');
    } catch (err) {
      console.error("Booking failed:", err);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFCFB]">
      {/* Navigation */}
      <nav className="p-4 md:p-6 flex items-center justify-between border-b border-olive/10 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md sticky top-0 z-50 transition-colors">
        <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setView(user ? 'dashboard' : 'landing')}>
          <div className="w-10 h-10 bg-olive rounded-2xl flex items-center justify-center shadow-lg shadow-olive/20">
            <Tractor className="text-white w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold serif text-olive tracking-tight">{t.title}</h1>
        </div>
        
        <div className="flex items-center space-x-4 md:space-x-8">
          <div className="hidden lg:flex items-center space-x-6 text-sm font-bold uppercase tracking-widest text-olive/80 dark:text-olive/60">
            <button onClick={() => setView(user ? 'dashboard' : 'landing')} className={cn("hover:text-olive transition-colors", (view === 'landing' || view === 'dashboard') && "text-olive underline underline-offset-4")}>Home</button>
            {user && <button onClick={() => setView('bookings')} className={cn("hover:text-olive transition-colors", view === 'bookings' && "text-olive underline underline-offset-4")}>{t.myBookings}</button>}
          </div>

          <div className="flex items-center space-x-4">
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 rounded-full bg-olive/10 text-olive hover:bg-olive/20 transition-colors"
            >
              {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            <div className="flex items-center space-x-2 bg-olive/10 p-1 rounded-full border border-olive/20">
              {(['en', 'kn', 'hi'] as Language[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={cn(
                    "px-3 py-1 rounded-full text-[10px] font-bold transition-all",
                    lang === l ? "bg-olive text-white shadow-md" : "text-olive/60 hover:text-olive"
                  )}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            {user ? (
              <div className="flex items-center space-x-4">
                <div className="w-8 h-8 rounded-full bg-olive/20 flex items-center justify-center text-olive font-bold text-xs border-2 border-olive/20">
                  {user.phoneNumber?.slice(-2) || 'U'}
                </div>
                <button onClick={handleLogout} className="text-olive/60 hover:text-olive transition-colors">
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <button 
                onClick={handleLogin}
                className="px-6 py-2 bg-olive text-white rounded-full font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-olive/20"
              >
                {t.login}
              </button>
            )}
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {view === 'landing' && (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1"
          >
            {/* Hero Section */}
            <section className="relative h-screen flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0">
                <img 
                  src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&q=80&w=1920" 
                  alt="Farm" 
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
              </div>
              
              <div className="relative z-10 max-w-4xl mx-auto text-center px-6 space-y-8">
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8 }}
                >
                  <h2 className="text-6xl md:text-8xl font-bold serif text-white leading-tight mb-6 drop-shadow-2xl">
                    {t.welcome}
                  </h2>
                  <p className="text-2xl md:text-3xl text-white/90 font-medium max-w-2xl mx-auto leading-relaxed drop-shadow-lg">
                    {t.tagline}
                  </p>
                </motion.div>

                <motion.button 
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleLogin}
                  className="px-12 py-5 bg-olive text-white rounded-full font-bold text-xl shadow-2xl hover:bg-olive-light transition-all"
                >
                  {t.login}
                </motion.button>
              </div>
            </section>

            {/* Why Choose Section */}
            <section className="py-32 bg-white dark:bg-zinc-900 transition-colors">
              <div className="max-w-6xl mx-auto px-6">
                <div className="text-center mb-20">
                  <h3 className="text-4xl md:text-5xl font-bold serif text-olive mb-4">{t.features}</h3>
                  <div className="w-24 h-1 bg-olive/20 mx-auto rounded-full" />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
                  {[
                    { icon: Zap, title: t.feature1, desc: t.feature1Desc },
                    { icon: Shield, title: t.feature2, desc: t.feature2Desc },
                    { icon: MessageSquare, title: t.feature3, desc: t.feature3Desc }
                  ].map((feature, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.2 }}
                      className="text-center space-y-6"
                    >
                      <div className="w-20 h-20 bg-olive/10 rounded-3xl flex items-center justify-center mx-auto text-olive">
                        <feature.icon className="w-10 h-10" />
                      </div>
                      <h4 className="text-2xl font-bold text-ink dark:text-white">{feature.title}</h4>
                      <p className="text-ink/70 dark:text-zinc-400 text-lg leading-relaxed">{feature.desc}</p>
                    </motion.div>
                  ))}
                </div>
              </div>
            </section>

            {/* How it Works Section */}
            <section className="py-32 bg-olive/5 dark:bg-zinc-950 transition-colors">
              <div className="max-w-6xl mx-auto px-6">
                <div className="text-center mb-20">
                  <h3 className="text-4xl md:text-5xl font-bold serif text-olive mb-4">{t.howItWorks}</h3>
                  <div className="w-24 h-1 bg-olive/20 mx-auto rounded-full" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-12 relative">
                  <div className="hidden md:block absolute top-1/2 left-0 w-full h-0.5 bg-olive/10 -translate-y-1/2 z-0" />
                  {[
                    { step: "01", title: t.step1, desc: t.step1Desc },
                    { step: "02", title: t.step2, desc: t.step2Desc },
                    { step: "03", title: t.step3, desc: t.step3Desc }
                  ].map((item, i) => (
                    <div key={i} className="relative z-10 bg-white dark:bg-zinc-900 p-10 rounded-[40px] shadow-xl border border-olive/5 text-center space-y-4">
                      <span className="text-5xl font-bold text-olive/10 serif block">{item.step}</span>
                      <h4 className="text-xl font-bold text-olive">{item.title}</h4>
                      <p className="text-ink/60 dark:text-zinc-400">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </motion.div>
        )}

        {view === 'dashboard' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex-1 flex items-center justify-center p-6"
          >
            <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-8">
              <button 
                onClick={() => setView('find')}
                className="group relative h-80 rounded-[40px] overflow-hidden shadow-2xl transition-transform hover:scale-[1.02]"
              >
                <img src="https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&q=80&w=800" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                <div className="absolute inset-0 bg-olive/60 backdrop-blur-[2px] group-hover:bg-olive/40 transition-colors" />
                <div className="relative h-full flex flex-col items-center justify-center text-white p-8 text-center space-y-4">
                  <div className="w-20 h-20 bg-white/20 rounded-3xl flex items-center justify-center backdrop-blur-md">
                    <Tractor className="w-10 h-10" />
                  </div>
                  <h3 className="text-3xl font-bold serif">{t.findEquipment}</h3>
                  <p className="text-white/80 font-medium">Browse available tools near you</p>
                </div>
              </button>

              <button 
                onClick={() => setView('list')}
                className="group relative h-80 rounded-[40px] overflow-hidden shadow-2xl transition-transform hover:scale-[1.02]"
              >
                <img src="https://images.unsplash.com/photo-1530267981675-90de28e3d5d7?auto=format&fit=crop&q=80&w=800" className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                <div className="absolute inset-0 bg-amber-700/60 backdrop-blur-[2px] group-hover:bg-amber-700/40 transition-colors" />
                <div className="relative h-full flex flex-col items-center justify-center text-white p-8 text-center space-y-4">
                  <div className="w-20 h-20 bg-white/20 rounded-3xl flex items-center justify-center backdrop-blur-md">
                    <Tractor className="w-10 h-10" />
                  </div>
                  <h3 className="text-3xl font-bold serif">{t.listEquipment}</h3>
                  <p className="text-white/80 font-medium">Earn by sharing your equipment</p>
                </div>
              </button>
            </div>
          </motion.div>
        )}

        {view === 'find' && (
          <motion.div
            key="find"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col h-[calc(100vh-88px)] overflow-hidden bg-olive/5 dark:bg-zinc-950"
          >
            {/* Voice Assistant Section - Prominent */}
            <div className="w-full p-6 border-b border-olive/10 bg-white dark:bg-zinc-900 shadow-sm">
              <div className="max-w-4xl mx-auto">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-2xl font-bold serif text-olive">{t.voiceAssistant}</h3>
                    <p className="text-sm text-ink/60 dark:text-zinc-400">Ask me to find or book equipment for you</p>
                  </div>
                  <button onClick={() => setView('dashboard')} className="text-sm font-bold text-olive/60 hover:text-olive">Back to Dashboard</button>
                </div>
                <VoiceAssistant lang={lang} user={user} activeEquipment={selectedEquipment} />
              </div>
            </div>

            {/* Equipment List Section */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
              <div className="max-w-4xl mx-auto space-y-6">
                <div className="flex items-center justify-between sticky top-0 bg-transparent py-2 z-10">
                  <h3 className="text-xl font-bold serif text-olive">{t.availableEquipment}</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {equipment.map((item) => (
                    <motion.div
                      key={item.id}
                      layoutId={item.id}
                      onClick={() => {
                        setSelectedEquipment(item);
                        setView('book');
                      }}
                      className="group bg-white dark:bg-zinc-900 p-4 rounded-3xl border border-olive/10 dark:border-white/5 hover:border-olive/30 transition-all flex items-center gap-6 cursor-pointer shadow-sm hover:shadow-md"
                    >
                      <img src={item.image} className="w-24 h-24 rounded-2xl object-cover" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="font-bold text-lg truncate dark:text-white">{item.name}</h4>
                          <div className="flex items-center gap-1 text-amber-600 text-sm">
                            <Star className="w-3 h-3 fill-current" />
                            <span>{item.rating}</span>
                          </div>
                        </div>
                        <p className="text-sm text-ink/60 dark:text-zinc-400 mb-2">{item.type} • {t.nearby}</p>
                        <div className="text-xl font-bold text-olive">₹{item.price}<span className="text-xs font-normal text-olive/60">{t.perHour}</span></div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {view === 'book' && selectedEquipment && (
          <motion.div
            key="book"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="flex-1 max-w-4xl mx-auto w-full p-6 md:p-12"
          >
            <button onClick={() => setView('find')} className="flex items-center gap-2 text-olive font-bold mb-8">
              <XCircle className="w-5 h-5" /> {t.backToSearch}
            </button>

            <div className="bg-white dark:bg-zinc-900 rounded-[40px] shadow-2xl overflow-hidden border border-olive/5 flex flex-col md:flex-row">
              <div className="md:w-1/2 h-64 md:h-auto">
                <img src={selectedEquipment.image} className="w-full h-full object-cover" />
              </div>
              <div className="md:w-1/2 p-8 md:p-12 space-y-8">
                <div>
                  <h2 className="text-3xl font-bold serif text-olive mb-2">{selectedEquipment.name}</h2>
                  <p className="text-ink/60 dark:text-zinc-400 font-medium">{selectedEquipment.type} • {selectedEquipment.rating} Rating</p>
                </div>

                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-olive/60">{t.date}</label>
                      <input type="date" className="w-full p-3 rounded-xl border border-olive/10 bg-olive/5 dark:bg-zinc-800 dark:text-white focus:outline-none focus:ring-2 ring-olive/20" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold uppercase tracking-widest text-olive/60">{t.time}</label>
                      <input type="time" className="w-full p-3 rounded-xl border border-olive/10 bg-olive/5 dark:bg-zinc-800 dark:text-white focus:outline-none focus:ring-2 ring-olive/20" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-olive/60">{t.hoursNeeded}</label>
                    <input type="number" min="1" defaultValue="1" className="w-full p-3 rounded-xl border border-olive/10 bg-olive/5 dark:bg-zinc-800 dark:text-white focus:outline-none focus:ring-2 ring-olive/20" />
                  </div>

                  <div className="flex items-center justify-between p-4 bg-olive/5 dark:bg-zinc-800 rounded-2xl">
                    <span className="font-bold text-olive">{t.operatorRequired}</span>
                    <input type="checkbox" className="w-6 h-6 accent-olive" />
                  </div>
                </div>

                <div className="pt-8 border-t border-olive/10">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-lg font-bold text-ink/60 dark:text-zinc-400">{t.totalPrice}</span>
                    <span className="text-3xl font-bold text-olive">₹{selectedEquipment.price}</span>
                  </div>
                  <button 
                    onClick={() => handleBooking({
                      equipmentId: selectedEquipment.id,
                      equipmentName: selectedEquipment.name,
                      date: '2026-03-27',
                      time: '10:00',
                      duration: 2,
                      needOperator: true
                    })}
                    className="w-full py-5 bg-olive text-white rounded-full font-bold text-xl shadow-xl hover:bg-olive-light transition-all"
                  >
                    {t.confirmYourBooking}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
        {view === 'bookings' && (
          <motion.div
            key="bookings"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="flex-1 max-w-4xl mx-auto w-full p-6 md:p-12"
          >
            <h2 className="text-3xl font-bold serif text-olive mb-8">{t.myBookings}</h2>
            {bookings.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 p-12 rounded-[40px] text-center space-y-6 border border-olive/10">
                <Calendar className="w-16 h-16 text-olive/20 mx-auto" />
                <p className="text-xl text-ink/60 dark:text-zinc-400">{t.noBookings}</p>
                <button onClick={() => setView('find')} className="px-8 py-3 bg-olive text-white rounded-full font-bold">{t.browseEquipment}</button>
              </div>
            ) : (
              <div className="space-y-4">
                {bookings.map((booking) => (
                  <div key={booking.id} className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-olive/10 flex items-center justify-between">
                    <div className="flex items-center gap-6">
                      <div className="w-16 h-16 bg-olive/10 rounded-2xl flex items-center justify-center text-olive">
                        <Tractor className="w-8 h-8" />
                      </div>
                      <div>
                        <h4 className="font-bold text-lg dark:text-white">{booking.equipmentName}</h4>
                        <p className="text-sm text-ink/60 dark:text-zinc-400">{booking.date} at {booking.time} • {booking.duration} hours</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-4 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold uppercase tracking-widest">{booking.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="py-24 bg-olive dark:bg-zinc-950 text-white/80 transition-colors">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-4 gap-16">
          <div className="col-span-1 md:col-span-2 space-y-8">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center shadow-inner">
                <Tractor className="text-white w-7 h-7" />
              </div>
              <h1 className="text-3xl font-bold serif text-white tracking-tight">{t.title}</h1>
            </div>
            <p className="text-white/60 text-lg leading-relaxed max-w-md">
              Leading the digital revolution in Indian agriculture through voice-first technology and smart equipment sharing.
            </p>
            <div className="flex items-center space-x-4">
              {['Twitter', 'Facebook', 'Instagram'].map(social => (
                <button key={social} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/20 transition-all">
                  <Zap className="w-5 h-5" />
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-6">
            <h5 className="font-bold text-white uppercase tracking-widest text-sm border-b border-white/10 pb-4">Quick Links</h5>
            <ul className="space-y-4 text-white/60 font-medium">
              <li><button onClick={() => setView(user ? 'dashboard' : 'landing')} className="hover:text-white transition-colors flex items-center space-x-2"><span>Home</span></button></li>
              <li><button onClick={() => setView('bookings')} className="hover:text-white transition-colors flex items-center space-x-2"><span>My Bookings</span></button></li>
              <li><button className="hover:text-white transition-colors flex items-center space-x-2"><span>Support</span></button></li>
              <li><button className="hover:text-white transition-colors flex items-center space-x-2"><span>Privacy Policy</span></button></li>
            </ul>
          </div>
          <div className="space-y-6">
            <h5 className="font-bold text-white uppercase tracking-widest text-sm border-b border-white/10 pb-4">Contact Us</h5>
            <div className="space-y-4 text-white/60">
              <p className="flex items-center space-x-3">
                <Globe className="w-5 h-5 text-white/40" />
                <span>support@kisanyantra.in</span>
              </p>
              <p className="flex items-center space-x-3">
                <Zap className="w-5 h-5 text-white/40" />
                <span>+91 800 123 4567</span>
              </p>
              <p className="text-xs text-white/30 pt-4">
                Available 24/7 for our farmers.
              </p>
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-6 pt-16 mt-16 border-t border-white/10 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-white/20">
            © 2026 {t.title} • Built for the modern Indian farmer
          </p>
        </div>
      </footer>
    </div>
  );
}
