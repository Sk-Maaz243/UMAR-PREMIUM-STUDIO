import React, { useState, useEffect, useRef } from 'react';
import { 
  Phone, 
  MessageCircle, 
  MapPin, 
  Clock, 
  ChevronRight, 
  Scissors, 
  ShoppingBag, 
  Users, 
  Lock, 
  X, 
  Settings,
  Menu,
  ChevronDown,
  Trash2,
  Star,
  LogOut,
  Upload
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import imageCompression from 'browser-image-compression';
import { 
  onSnapshot, 
  collection, 
  doc, 
  setDoc, 
  addDoc, 
  deleteDoc, 
  query, 
  orderBy,
  getDoc,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { db, auth, handleFirestoreError, OperationType } from './lib/firebase';

// --- Types ---
interface Product {
  id: string;
  name: string;
  price: number;
  image: string;
  timestamp: number;
}

interface ServicePlan {
  id: string;
  title: string;
  desc: string;
  price: string;
  image: string;
}

interface Review {
  id: string;
  name: string;
  rating: number;
  message: string;
  images?: string[];
  timestamp: number;
}

interface AppSettings {
  whatsappNumber: string;
  priceCustom: number;
  priceReadyMade: number;
  address: string;
  services: string[];
  products: Product[];
  galleryImages: string[];
  heroBgImage: string;
  servicePlans: ServicePlan[];
  reviews: Review[];
}

// --- Constants ---
const DEFAULT_SETTINGS: AppSettings = {
  whatsappNumber: '9130157512',
  priceCustom: 250,
  priceReadyMade: 550,
  address: '8359+QJV, Aampada Rd, Avachit Pada, Bhiwandi, Maharashtra 421302',
  services: [
    'Custom Makna Stitching',
    'Ready-made Makna',
    'Bulk Orders for Umrah & Hajj'
  ],
  products: [],
  galleryImages: [
    'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&q=80&w=600',
    'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&q=80&w=600',
    'https://images.unsplash.com/photo-1584444589136-965a34e0220c?auto=format&fit=crop&q=80&w=600',
    'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&q=80&w=600'
  ],
  heroBgImage: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&q=80&w=1200',
  servicePlans: [
    { 
      id: '01',
      title: 'Custom Stitching', 
      desc: 'Precision tailoring with your provided fabric and accessories.',
      price: '₹250',
      image: 'https://images.unsplash.com/photo-1517677208171-0bc6725a3e60?auto=format&fit=crop&q=80&w=400'
    },
    { 
      id: '02',
      title: 'Ready-made Makna', 
      desc: 'Highest quality modest wear across standard sizes and colors.',
      price: '₹550',
      image: 'https://images.unsplash.com/photo-1509319117193-57bab727e09d?auto=format&fit=crop&q=80&w=400'
    },
    { 
      id: '03',
      title: 'Bulk Provision', 
      desc: 'Dedicated production line for Umrah & Hajj travel organizations.',
      price: 'Custom Quotation',
      image: 'https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&q=80&w=400'
    }
  ],
  reviews: [
    { id: '1', name: 'Zoya Khan', rating: 5, message: 'Excellent quality stitching. The fit is perfect for my Umrah trip.', timestamp: Date.now() - 86400000 * 2 },
    { id: '2', name: 'Ayesha Ahmed', rating: 4, message: 'Very professional service. Highly recommended for bulk orders.', timestamp: Date.now() - 86400000 * 5 }
  ]
};

// --- Components ---

const SewingIcon = ({ className }: { className?: string }) => (
  <svg 
    viewBox="0 0 24 24" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg" 
    className={className}
  >
    {/* Needle */}
    <path 
      d="M19 5L5 19" 
      stroke="currentColor" 
      strokeWidth="1.5" 
      strokeLinecap="round" 
    />
    <circle cx="19" cy="5" r="1.5" fill="currentColor" />
    <path d="M18.5 5.5L19.5 4.5" stroke="white" strokeWidth="0.5" strokeLinecap="round" />
    
    {/* Thread */}
    <path 
      d="M4 12C4 12 6 10 9 10C12 10 14 14 17 14C20 14 22 12 22 12" 
      stroke="#C5A149" 
      strokeWidth="1" 
      strokeLinecap="round" 
      strokeDasharray="2 2"
      className="opacity-80"
    />
    <path 
      d="M2 15C2 15 4 13 7 13C10 13 12 17 15 17C18 17 20 15 20 15" 
      stroke="#C1A14E" 
      strokeWidth="0.8" 
      strokeLinecap="round" 
      opacity="0.4"
    />
  </svg>
);

const NavItem = ({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: () => void }) => (
  <a 
    href={href} 
    onClick={onClick}
    className="text-[11px] font-bold uppercase tracking-widest hover:text-brand-gold transition-colors duration-200"
  >
    {children}
  </a>
);

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showReviewPrompt, setShowReviewPrompt] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Password change states (used for current settings update if needed)
  const [verifyOldPass, setVerifyOldPass] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [passUpdateError, setPassUpdateError] = useState('');
  const [passUpdateSuccess, setPassUpdateSuccess] = useState('');

  // Review Form Images
  const [reviewImages, setReviewImages] = useState<string[]>([]);
  const [reviewFilter, setReviewFilter] = useState<number | 'all'>('all');
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdImage, setNewProdImage] = useState<string | null>(null);
  const [activeAdminTab, setActiveAdminTab] = useState<'settings' | 'products'>('settings');

  const scrollToSection = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);
    
    // Give time for menu closure state to update and layout to stabilize
    setTimeout(() => {
      const element = document.getElementById(id);
      if (element) {
        const offset = 80; // Header height
        const bodyRect = document.body.getBoundingClientRect().top;
        const elementRect = element.getBoundingClientRect().top;
        const elementPosition = elementRect - bodyRect;
        const offsetPosition = elementPosition - offset;

        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
        
        // Update URL hash without jumping
        window.history.pushState(null, '', `#${id}`);
      }
    }, 150);
  };

  // Firebase Real-time listeners
  useEffect(() => {
    // Auth listener
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });

    // Settings listener
    const unsubscribeSettings = onSnapshot(doc(db, 'settings', 'main'), (snapshot) => {
      if (snapshot.exists()) {
        setSettings(prev => ({ ...prev, ...snapshot.data() }));
      }
    }, (error) => {
      // Only handle error if it's not a permission error during initial load, 
      // or if it's genuinely failing to READ.
      console.warn("Settings fetch failed or restricted:", error.message);
    });

    // Products listener
    const unsubscribeProducts = onSnapshot(query(collection(db, 'products'), orderBy('timestamp', 'desc')), (snapshot) => {
      const prods: Product[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        const timestamp = data.timestamp?.toMillis ? data.timestamp.toMillis() : (data.timestamp || Date.now());
        prods.push({ id: doc.id, ...data, timestamp } as Product);
      });
      setSettings(prev => ({ ...prev, products: prods }));
    }, (error) => {
      console.warn("Products fetch failed or restricted:", error.message);
    });

    // Service Plans listener
    const unsubscribeServices = onSnapshot(collection(db, 'servicePlans'), (snapshot) => {
      const plans: ServicePlan[] = [];
      snapshot.forEach(doc => plans.push({ id: doc.id, ...doc.data() } as ServicePlan));
      
      // If we have any plans from Firestore, we merge them with defaults to ensure 3 are always present
      if (plans.length > 0) {
        const mergedPlans = DEFAULT_SETTINGS.servicePlans.map(dp => {
          const found = plans.find(p => p.id === dp.id || p.title === dp.title);
          return found ? { ...dp, ...found } : dp;
        });
        setSettings(prev => ({ ...prev, servicePlans: mergedPlans }));
      }
    }, (error) => {
      console.warn("Service plans fetch failed or restricted:", error.message);
    });

    // Reviews listener
    const unsubscribeReviews = onSnapshot(query(collection(db, 'reviews'), orderBy('timestamp', 'desc')), (snapshot) => {
      const revs: Review[] = [];
      snapshot.forEach(doc => {
        const data = doc.data();
        const timestamp = data.timestamp?.toMillis ? data.timestamp.toMillis() : (data.timestamp || Date.now());
        revs.push({ id: doc.id, ...data, timestamp } as Review);
      });
      setSettings(prev => ({ ...prev, reviews: revs }));
    }, (error) => {
      console.warn("Reviews fetch failed or restricted:", error.message);
    });

    return () => {
      unsubscribeAuth();
      unsubscribeSettings();
      unsubscribeProducts();
      unsubscribeServices();
      unsubscribeReviews();
    };
  }, []);

  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const email = loginEmail.includes('@') ? loginEmail : `${loginEmail.trim()}@umarstudio.com`;
      await signInWithEmailAndPassword(auth, email, loginPass);
    } catch (error: any) {
      setLoginError(error.message || 'Login failed');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const uploadFile = async (file: File, _folder: string): Promise<string> => {
    setIsUploading(true);
    try {
      // Options for compression to keep base64 string small for Firestore
      const options = {
        maxSizeMB: 0.1, // 100KB is plenty for small UI images
        maxWidthOrHeight: 800,
        useWebWorker: true
      };
      
      const compressedFile = await imageCompression(file, options);
      
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(compressedFile);
      });
    } catch (error) {
      console.error('Compression/Upload failed', error);
      throw error;
    } finally {
      setIsUploading(false);
    }
  };

  const addProduct = async () => {
    if (!newProdName || !newProdPrice || !newProdImage) return;
    const priceNum = parseInt(newProdPrice);
    if (isNaN(priceNum)) return;

    try {
      await addDoc(collection(db, 'products'), {
        name: newProdName,
        price: priceNum,
        image: newProdImage,
        timestamp: serverTimestamp()
      });
      setNewProdName('');
      setNewProdPrice('');
      setNewProdImage(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'products');
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
    }
  };

  const saveSettingsToFirebase = async (newSettings: Partial<AppSettings>) => {
    try {
      const { products, reviews, servicePlans, ...rest } = newSettings as any;
      await setDoc(doc(db, 'settings', 'main'), rest, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'settings/main');
    }
  };

  const openWhatsApp = (type?: string, prodName?: string) => {
    const context = prodName ? `regarding: ${prodName}` : '';
    const text = encodeURIComponent(`Hello, I want to order Makna stitching ${context}.\n\nName:\nQuantity:\nType: ${type || '(Custom / Ready-made)'}\nAddress:`);
    let num = settings.whatsappNumber.replace(/\D/g, '');
    if (num.length === 10) num = '91' + num;
    window.open(`https://wa.me/${num}?text=${text}`, '_blank');
    
    // Show review prompt after a short delay to encourage feedback
    setTimeout(() => {
      setShowReviewPrompt(true);
      document.getElementById('reviews-form')?.scrollIntoView({ behavior: 'smooth' });
    }, 1500);
  };

  return (
    <div className="min-h-screen selection:bg-brand-gold/30">
      {/* WhatsApp Floating Button */}
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => openWhatsApp()}
        className="fixed bottom-6 right-6 z-40 bg-green-500 text-white p-4 rounded-full shadow-2xl flex items-center justify-center"
        aria-label="Contact on WhatsApp"
      >
        <MessageCircle size={28} />
      </motion.button>

      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-30 bg-white border-b border-brand-green/10">
        <div className="max-w-7xl mx-auto px-6 md:px-12 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4 cursor-pointer group" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="w-10 h-10 bg-brand-green/5 rounded-full flex items-center justify-center p-2 group-hover:bg-brand-gold/10 transition-colors">
              <SewingIcon className="w-full h-full text-brand-green" />
            </div>
            <div className="flex flex-col md:flex-row md:items-center md:gap-2">
              <span className="text-xl md:text-2xl font-serif font-black tracking-tighter uppercase leading-none">Umar</span>
              <span className="text-[10px] md:text-xs text-brand-gold font-black uppercase tracking-[0.3em] leading-none">Premium Studio</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6">
            <a href="#home" onClick={(e) => scrollToSection(e, 'home')} className="text-[11px] font-bold uppercase tracking-widest hover:text-brand-gold transition-colors">Home</a>
            <a href="#services" onClick={(e) => scrollToSection(e, 'services')} className="text-[11px] font-bold uppercase tracking-widest hover:text-brand-gold transition-colors">Services</a>
            <a href="#bulk" onClick={(e) => scrollToSection(e, 'bulk')} className="text-[11px] font-bold uppercase tracking-widest hover:text-brand-gold transition-colors">Bulk Orders</a>
            <a href="#contact" onClick={(e) => scrollToSection(e, 'contact')} className="text-[11px] font-bold uppercase tracking-widest hover:text-brand-gold transition-colors">Contact</a>
            
            <div className="flex items-center gap-3 ml-4">
              <button 
                onClick={() => openWhatsApp()}
                className="bg-brand-green text-brand-cream px-6 py-2.5 text-[10px] font-bold uppercase tracking-widest rounded-full shadow-lg hover:bg-brand-green-light transition-all"
              >
                Order on WhatsApp
              </button>
              
              <button 
                onClick={() => setIsAdminOpen(true)}
                className="p-2 text-brand-green/20 hover:text-brand-gold transition-colors flex items-center gap-2 group"
                title="Admin Control"
              >
                <Settings size={18} />
                <span className="text-[8px] font-black uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">Admin</span>
              </button>
            </div>
          </nav>

          <div className="flex items-center gap-2 md:hidden">
            <button 
              onClick={() => setIsAdminOpen(true)}
              className="p-3 text-brand-green/30 hover:text-brand-gold transition-colors"
              title="Admin Control"
            >
              <Settings size={20} />
            </button>
            <button 
              className="p-3 text-brand-green"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -20, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -20, height: 0 }}
              className="md:hidden bg-brand-cream border-b border-neutral-100 overflow-hidden shadow-2xl flex flex-col"
            >
              <div className="flex flex-col p-8 gap-2">
                <div className="flex flex-col">
                  <a 
                    href="#home" 
                    onClick={(e) => scrollToSection(e, 'home')}
                    className="text-left text-lg font-black py-4 border-b border-brand-green/5 text-brand-green uppercase tracking-widest block cursor-pointer active:bg-brand-gold/5"
                  >
                    Home
                  </a>
                  <a 
                    href="#services" 
                    onClick={(e) => scrollToSection(e, 'services')}
                    className="text-left text-lg font-black py-4 border-b border-brand-green/5 text-brand-green uppercase tracking-widest block cursor-pointer active:bg-brand-gold/5"
                  >
                    Services
                  </a>
                  <a 
                    href="#bulk" 
                    onClick={(e) => scrollToSection(e, 'bulk')}
                    className="text-left text-lg font-black py-4 border-b border-brand-green/5 text-brand-green uppercase tracking-widest block cursor-pointer active:bg-brand-gold/5"
                  >
                    Bulk Orders
                  </a>
                  <a 
                    href="#contact" 
                    onClick={(e) => scrollToSection(e, 'contact')}
                    className="text-left text-lg font-black py-4 text-brand-green uppercase tracking-widest block cursor-pointer active:bg-brand-gold/5"
                  >
                    Contact
                  </a>
                </div>
                
                <div className="mt-6">
                  <button 
                    onClick={() => { openWhatsApp(); setIsMobileMenuOpen(false); }}
                    className="w-full bg-brand-green text-brand-cream px-8 py-5 rounded-full text-xs font-black uppercase tracking-widest shadow-xl active:scale-95 transition-transform"
                  >
                    Order on WhatsApp
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Hero Section */}
      <section id="home" className="pt-20 min-h-[90vh] flex flex-col md:flex-row overflow-hidden border-b border-brand-green/10 relative">
        <div className="md:w-[60%] p-6 md:p-16 flex flex-col justify-center bg-brand-cream relative overflow-hidden">
          {/* Hero Background Image with Overlay */}
          <div className="absolute inset-0 z-0 pointer-events-none opacity-20">
            {settings.heroBgImage && (
              <img 
                src={settings.heroBgImage} 
                alt="Hero Pattern" 
                className="w-full h-full object-cover grayscale brightness-90 mix-blend-multiply"
                referrerPolicy="no-referrer"
              />
            )}
          </div>
          <div className="absolute inset-0 z-1 bg-gradient-to-r from-brand-cream/60 via-brand-cream/40 to-transparent"></div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="relative z-10"
          >
            <div className="mb-6 inline-block px-3 py-1 border border-brand-gold text-brand-gold text-[10px] font-bold uppercase tracking-widest rounded-sm">
              Trusted Tailoring Since 2012
            </div>
            <h1 className="text-4xl md:text-8xl font-serif leading-[0.85] mb-6 md:mb-8 font-black uppercase">
              Premium <br/>
              <span className="text-brand-gold italic">Makna</span> <br/>
              Stitching.
            </h1>
            <p className="text-lg md:text-xl text-brand-green/70 font-light max-w-md leading-relaxed mb-12">
              Perfectly tailored Islamic wear for your daily life, Umrah, and Hajj journeys. Precision in every stitch.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <button 
                onClick={() => openWhatsApp()}
                className="bg-brand-green text-brand-cream px-10 py-4 rounded-full font-bold uppercase text-xs tracking-widest shadow-2xl hover:scale-105 transition-all"
              >
                Start Your Order
              </button>
              <a 
                href="#services"
                className="border border-brand-green text-brand-green px-10 py-4 rounded-full font-bold uppercase text-xs tracking-widest hover:bg-brand-green/5 transition-all flex items-center justify-center"
              >
                Explore Services
              </a>
            </div>
          </motion.div>
        </div>

        <div className="md:w-[40%] bg-brand-green p-8 md:p-12 flex flex-col justify-center relative overflow-hidden">
          <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#B4914A 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, rotate: -2 }}
            whileInView={{ opacity: 1, scale: 1, rotate: -1 }}
            viewport={{ once: true }}
            transition={{ duration: 1 }}
            className="bg-brand-cream p-8 md:p-10 rounded-2xl shadow-2xl relative z-10 mb-8"
          >
            <div className="flex justify-between items-start mb-8">
              <h2 className="text-3xl font-serif font-black italic text-brand-green">Price Highlights</h2>
              <div className="h-px w-16 bg-brand-gold mt-6 tracking-widest"></div>
            </div>
            <div className="space-y-6">
              <div className="flex justify-between items-center border-b border-brand-green/5 pb-4">
                <span className="text-xs uppercase font-black tracking-tight text-brand-green/60 uppercase">Custom Service</span>
                <span className="font-serif text-3xl font-black text-brand-green">₹{settings.priceCustom}</span>
              </div>
              <div className="flex justify-between items-center border-b border-brand-green/5 pb-4">
                <span className="text-xs uppercase font-black tracking-tight text-brand-green/60 uppercase">Ready-made</span>
                <span className="font-serif text-3xl font-black text-brand-green">₹{settings.priceReadyMade}</span>
              </div>
              <div className="flex justify-between items-center pt-2">
                <span className="text-[11px] text-brand-gold uppercase font-black tracking-widest">Bulk (Groups)</span>
                <span className="text-[9px] uppercase font-black px-3 py-1 bg-brand-green text-white rounded">Contact Us</span>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 }}
            className="border-2 border-brand-gold/40 p-8 rounded-2xl relative z-10 text-white"
          >
            <p className="text-spacing-wide text-brand-gold mb-3">Hajj & Umrah Specialty</p>
            <p className="text-xl font-serif mb-6 leading-snug">Accepting Bulk Orders for travel groups. 7-day express delivery available.</p>
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
              <span className="text-[10px] opacity-70 tracking-widest uppercase font-bold">Booking Open Now</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="py-12 md:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 border-b border-brand-green/10 pb-12">
            <div className="max-w-xl">
              <span className="text-spacing-wide text-brand-gold mb-4 block">Available Solutions</span>
              <h2 className="text-4xl md:text-7xl font-serif">Services for Every Occasion</h2>
            </div>
            <p className="hidden md:block text-brand-green/50 max-w-xs text-sm leading-relaxed mb-2">
              From individual custom work to large-scale supply for pilgrim groups. Perfection in every line.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-12">
            {settings.servicePlans.map((service, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -5 }}
                className="group cursor-pointer"
              >
                <div className="aspect-square overflow-hidden rounded-2xl mb-6 shadow-lg border border-brand-green/5">
                  <img 
                    src={service.image} 
                    className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-500" 
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="mb-4 flex justify-between items-baseline">
                  <span className="text-brand-gold font-serif text-2xl font-black italic">{service.id}</span>
                  <div className="h-px bg-brand-green/10 flex-grow mx-4"></div>
                </div>
                <h3 className="text-2xl mb-3 font-serif group-hover:text-brand-gold transition-colors">{service.title}</h3>
                <p className="text-brand-green/60 mb-6 leading-relaxed text-sm h-12 overflow-hidden">
                  {service.desc}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-brand-green font-black text-lg">{service.price}</span>
                  <button 
                    onClick={() => openWhatsApp(service.title.includes('Custom') ? 'Custom' : 'Ready-made')}
                    className="text-brand-gold text-[10px] uppercase font-bold tracking-widest flex items-center gap-2 hover:gap-3 transition-all"
                  >
                    ORDER NOW <ChevronRight size={14} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>


      {/* Studio Process Section */}
      <section className="py-24 bg-brand-green text-white overflow-hidden relative">
        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#C5A149 1px, transparent 1px)', backgroundSize: '40px 40px' }}></div>
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="text-center mb-20">
            <span className="text-brand-gold text-spacing-wide block mb-4">Precision & Grace</span>
            <h2 className="text-5xl md:text-7xl font-serif mb-6">The Umar Method</h2>
            <div className="h-px w-24 bg-brand-gold mx-auto"></div>
          </div>

          <div className="grid md:grid-cols-4 gap-8">
            {[
              { num: '01', title: 'Consultation', desc: 'Detailed discussion on fabric, design, and size preferences via WhatsApp.' },
              { num: '02', title: 'Measurement', desc: 'Precision mapping for the perfect fit, ensuring comfort for long hours of wear.' },
              { num: '03', title: 'Craftsmanship', desc: 'Expert stitching by master tailors with decades of experience in Islamic modwear.' },
              { num: '04', title: 'Quality Check', desc: 'Every garment undergoes a strict 12-point inspection before final packaging.' }
            ].map((step, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="relative p-8 border border-white/10 rounded-3xl bg-white/5 backdrop-blur-sm group hover:border-brand-gold/40 transition-all"
              >
                <span className="text-brand-gold font-serif text-3xl italic block mb-6">{step.num}</span>
                <h3 className="text-xl font-bold mb-4 tracking-tight">{step.title}</h3>
                <p className="text-white/60 text-sm leading-relaxed">{step.desc}</p>
                <div className="absolute -bottom-2 -right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Scissors className="text-brand-gold/20" size={48} />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Bulk Orders CTA */}
      <section id="bulk" className="py-12 md:py-24 bg-brand-gold/5 relative overflow-hidden px-4">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center gap-16">
          <div className="md:w-1/2 order-2 md:order-1">
            <div className="grid grid-cols-2 gap-4">
              {settings.galleryImages.map((img, i) => (
                <img 
                  key={i}
                  src={img} 
                  className={`rounded-2xl w-full object-cover shadow-lg ${i === 1 || i === 2 ? 'h-64' : 'h-48'} ${i === 1 ? 'mt-8' : ''} ${i === 2 ? '-mt-16' : ''}`} 
                  referrerPolicy="no-referrer" 
                  alt={`Workshop Gallery ${i + 1}`} 
                />
              ))}
            </div>
          </div>
          <div className="md:w-1/2 order-1 md:order-2">
            <h2 className="text-4xl md:text-5xl mb-6">Partnering with Umrah & Hajj Groups</h2>
            <p className="text-lg text-neutral-600 mb-8 leading-relaxed">
              We specialize in fulfilling bulk orders for pilgrimage groups. Whether you need 5 or 500 Maknas, we ensure uniform quality, timely delivery, and competitive rates.
            </p>
            <ul className="space-y-4 mb-10">
              {[
                'Standardized Designs for Groups',
                'Fast Turnaround Time',
                'Quality Inspection per Garment',
                'Convenient WhatsApp Coordination'
              ].map((item, i) => (
                <li key={i} className="flex items-center gap-3 text-neutral-700 font-medium">
                  <div className="w-6 h-6 bg-brand-green text-white rounded-full flex items-center justify-center text-[10px]">
                    \u2713
                  </div>
                  {item}
                </li>
              ))}
            </ul>
            <button 
              onClick={() => openWhatsApp()}
              className="bg-brand-green text-white px-8 py-4 rounded-full font-bold shadow-xl flex items-center gap-3"
            >
              <MessageCircle size={20} /> Discuss Bulk Order
            </button>
          </div>
        </div>
      </section>

      {/* Gallery Section */}
      {settings.products.length > 0 && (
        <section id="collection" className="py-24 bg-white border-y border-brand-green/5">
          <div className="max-w-7xl mx-auto px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
              <div>
                <span className="text-spacing-wide text-brand-gold mb-3 block">New Collection</span>
                <h2 className="text-4xl md:text-6xl font-serif">Featured Arrivals</h2>
              </div>
              <p className="text-brand-green/40 text-sm font-bold uppercase tracking-widest">
                {settings.products.length} Designs Available
              </p>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
              {settings.products.map((product) => (
                <motion.div 
                  key={product.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  whileHover={{ y: -8 }}
                  className="group cursor-pointer"
                >
                  <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-neutral-100 relative shadow-xl shadow-brand-green/5">
                    {product.image && (
                      <img 
                        src={product.image} 
                        alt={product.name} 
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <div className="absolute top-4 right-4 bg-brand-green text-brand-cream px-4 py-2 rounded-full font-serif font-black shadow-lg">
                      ₹{product.price}
                    </div>
                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button 
                        onClick={() => openWhatsApp('Product Order', product.name)}
                        className="bg-brand-cream text-brand-green px-8 py-3 rounded-full font-bold uppercase text-[10px] tracking-widest shadow-2xl"
                      >
                        Inquire on WhatsApp
                      </button>
                    </div>
                  </div>
                  <div className="mt-6 flex justify-between items-start">
                    <div>
                      <h3 className="text-2xl font-serif mb-1 group-hover:text-brand-gold transition-colors">{product.name}</h3>
                      <p className="text-[10px] uppercase font-black text-brand-green/40 tracking-[0.2em]">Authentic Premium Makna</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Reviews Section */}
      <section className="py-24 bg-brand-cream/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-8">
            <div className="max-w-xl">
              <span className="text-spacing-wide text-brand-gold mb-4 block">Feedback</span>
              <h2 className="text-5xl md:text-7xl font-serif">Customer Reviews</h2>
              <p className="text-brand-green/60 mt-6 leading-relaxed">
                We take pride in our stitching. See what our valued customers have to say about their experience with Umar Premium Studio.
              </p>
              
              <div className="flex flex-wrap gap-2 mt-8">
                <button 
                  onClick={() => setReviewFilter('all')}
                  className={`px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${reviewFilter === 'all' ? 'bg-brand-green text-white' : 'bg-white text-brand-green border border-brand-green/10 hover:bg-neutral-50'}`}
                >
                  All ({settings.reviews.length})
                </button>
                {[5, 4, 3, 2, 1].map(rating => {
                  const count = settings.reviews.filter(r => r.rating === rating).length;
                  if (count === 0 && reviewFilter !== rating) return null;
                  return (
                    <button 
                      key={rating}
                      onClick={() => setReviewFilter(rating)}
                      className={`px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${reviewFilter === rating ? 'bg-brand-gold text-brand-green' : 'bg-white text-brand-green border border-brand-green/10 hover:bg-neutral-50'}`}
                    >
                      {rating} Stars ({count})
                    </button>
                  );
                })}
                <button 
                  onClick={() => document.getElementById('reviews-form')?.scrollIntoView({ behavior: 'smooth' })}
                  className="px-6 py-2 bg-brand-gold text-brand-green rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg hover:scale-105 transition-all ml-auto"
                >
                  Write a Review
                </button>
              </div>
            </div>
            
            {/* Rating Summary Chart */}
            <div className="bg-white p-8 rounded-[32px] shadow-xl border border-brand-green/5 min-w-[300px]">
              <div className="flex items-center gap-4 mb-6">
                <span className="text-5xl font-serif font-black text-brand-green">
                  {(settings.reviews.reduce((acc, r) => acc + r.rating, 0) / (settings.reviews.length || 1)).toFixed(1)}
                </span>
                <div>
                  <div className="flex gap-1 text-brand-gold">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={16} fill={star <= 4.5 ? "currentColor" : "none"} />
                    ))}
                  </div>
                  <p className="text-[10px] font-bold text-brand-green/40 mt-1 uppercase tracking-widest">{settings.reviews.length} Reviews</p>
                </div>
              </div>
              <div className="space-y-2">
                {[5, 4, 3, 2, 1].map((rating) => {
                  const count = settings.reviews.filter(r => r.rating === rating).length;
                  const percentage = (count / (settings.reviews.length || 1)) * 100;
                  return (
                    <div key={rating} className="flex items-center gap-3">
                      <span className="text-[10px] font-black text-brand-green/40 w-4">{rating}</span>
                      <div className="flex-1 h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                        <div className="h-full bg-brand-gold rounded-full" style={{ width: `${percentage}%` }}></div>
                      </div>
                      <span className="text-[10px] font-black text-brand-green/40 w-8 text-right">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {settings.reviews
              .filter(r => reviewFilter === 'all' || r.rating === reviewFilter)
              .map((review) => (
              <motion.div 
                key={review.id}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                className="bg-white p-10 rounded-[32px] shadow-sm border border-neutral-100 flex flex-col"
              >
                <div className="flex gap-1 text-brand-gold mb-6">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={14} fill={i < review.rating ? "currentColor" : "none"} />
                  ))}
                </div>
                <p className="text-brand-green/80 italic mb-6 leading-relaxed font-medium">"{review.message}"</p>
                
                {/* Review Images Grid */}
                {review.images && review.images.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 mb-8">
                    {review.images.map((img, idx) => img ? (
                      <img 
                        key={idx} 
                        src={img} 
                        className="w-full h-24 object-cover rounded-xl" 
                        alt="Review Attachment" 
                      />
                    ) : null)}
                  </div>
                )}

                <div className="mt-auto flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-brand-green/10 flex items-center justify-center text-brand-green font-black font-serif text-lg">
                    {review.name.charAt(0)}
                  </div>
                  <div>
                    <h4 className="font-serif font-black text-brand-green">{review.name}</h4>
                    <p className="text-[10px] font-bold text-brand-green/30 uppercase tracking-widest">Verified Customer</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Review Form */}
          <div id="reviews-form" className="mt-20 max-w-2xl mx-auto bg-brand-green p-12 rounded-[40px] text-white shadow-2xl relative overflow-hidden">
            {showReviewPrompt && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute top-0 left-0 right-0 bg-brand-gold text-brand-green py-3 px-6 text-center text-[10px] font-black uppercase tracking-widest z-20 flex items-center justify-between"
              >
                <span>Share your experience with your order!</span>
                <button onClick={() => setShowReviewPrompt(false)}><X size={14} /></button>
              </motion.div>
            )}
            
            <div className="relative z-10">
              <h3 className="text-3xl font-serif mb-2 text-center">Leave a Review</h3>
              <p className="text-white/60 text-sm mb-10 text-center">Your feedback helps us maintain our premium quality. Attach photos of your work!</p>
              
              <form 
                onSubmit={async (e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  const newReview: any = {
                    name: formData.get('name') as string,
                    rating: Number(formData.get('rating')),
                    message: formData.get('message') as string,
                    images: reviewImages,
                    timestamp: serverTimestamp()
                  };
                  try {
                    await addDoc(collection(db, 'reviews'), newReview);
                    setReviewImages([]);
                    setShowReviewPrompt(false);
                    (e.target as HTMLFormElement).reset();
                  } catch (error) {
                    handleFirestoreError(error, OperationType.CREATE, 'reviews');
                  }
                }}
                className="space-y-6"
              >
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Full Name</label>
                    <input name="name" required className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 focus:outline-none focus:border-brand-gold" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Rating (1-5)</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <label key={star} className="cursor-pointer">
                          <input type="radio" name="rating" value={star} className="hidden peer" defaultChecked={star === 5} />
                          <Star className="text-white/40 peer-checked:text-brand-gold transition-colors" fill="currentColor" />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] font-black uppercase tracking-widest opacity-60 font-black">Your Experience</label>
                    <span className="text-[8px] font-black text-brand-gold uppercase tracking-widest opacity-80 decoration-brand-gold/30 underline cursor-help" title="Face Opening, Length, Comfort">Mention fit details!</span>
                  </div>
                  <textarea name="message" required rows={4} className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 focus:outline-none focus:border-brand-gold"></textarea>
                </div>

                <div className="space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-widest opacity-60 block">Attach Photos (Optional)</label>
                  <div className="flex flex-wrap gap-4">
                    {reviewImages.map((img, idx) => (
                      <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden group">
                        {img && <img src={img} className="w-full h-full object-cover" />}
                        <button 
                          type="button"
                          onClick={() => setReviewImages(reviewImages.filter((_, i) => i !== idx))}
                          className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X size={14} className="text-white" />
                        </button>
                      </div>
                    ))}
                    {reviewImages.length < 4 && (
                      <label className="w-16 h-16 rounded-lg border-2 border-dashed border-white/20 flex items-center justify-center cursor-pointer hover:border-brand-gold transition-colors">
                        <input 
                          type="file" 
                          accept="image/*" 
                          multiple 
                          className="hidden" 
                          onChange={async (e) => {
                            const files = Array.from(e.target.files || []) as File[];
                            for (const file of files) {
                              try {
                                const url = await uploadFile(file, 'reviews');
                                setReviewImages(prev => [...prev, url].slice(0, 4));
                              } catch (err) {
                                console.error(err);
                              }
                            }
                          }}
                        />
                        <span className="text-2xl opacity-20">+</span>
                      </label>
                    )}
                  </div>
                </div>

                <button type="submit" className="w-full bg-brand-gold text-brand-green font-bold py-4 rounded-xl shadow-xl hover:bg-white transition-colors uppercase tracking-widest text-xs">
                  Post Review
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-24 bg-white px-6">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-16">
            <span className="text-brand-gold text-spacing-wide block mb-4">Clear Communication</span>
            <h2 className="text-4xl md:text-5xl font-serif">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-4">
            {[
              { q: "How long does custom stitching take?", a: "Standard production time is 5-7 working days. Express service (24-48 hours) is available for urgent pilgrims at a small premium." },
              { q: "Do I need to bring my own fabric?", a: "We specialize in 'Premium Stitching' using your provided fabric, but we also have a selection of premium ready-made Maknas if you prefer." },
              { q: "Can you handle large group orders for Haj committees?", a: "Yes, we have a dedicated bulk production line. We recommend contacting us at least 15 days in advance for orders exceeding 50 units." },
              { q: "What measurements do I need to provide?", a: "For Makna, the primary measurements are Face Opening, Length (Front & Back), and Shoulder Width. We can guide you via WhatsApp video call for precision." }
            ].map((faq, i) => (
              <details key={i} className="group border border-neutral-100 rounded-2xl overflow-hidden shadow-sm">
                <summary className="flex items-center justify-between p-6 cursor-pointer list-none bg-neutral-50/50 group-open:bg-brand-green group-open:text-white transition-all">
                  <span className="font-bold text-sm tracking-tight">{faq.q}</span>
                  <ChevronDown className="group-open:rotate-180 transition-transform" size={18} />
                </summary>
                <div className="p-6 text-sm text-neutral-600 leading-relaxed bg-white font-medium">
                  {faq.a}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-24 px-4 bg-white">
        <div className="max-w-7xl mx-auto space-y-16">
          <div className="grid md:grid-cols-2 gap-16 items-start">
            <div className="space-y-12">
              <div>
                <h2 className="text-4xl md:text-5xl mb-8">Get In Touch</h2>
                <p className="text-neutral-500 font-medium leading-relaxed max-w-md">
                  Have questions about our custom stitching or ready-made collections? Feel free to reach out to us.
                </p>
              </div>
              
              <div className="space-y-10">
                <div className="flex gap-6">
                  <div className="bg-brand-green/10 p-4 rounded-2xl text-brand-green shrink-0">
                    <MapPin size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg mb-2">Our Address</h4>
                    <address className="text-neutral-600 leading-relaxed max-w-sm not-italic">
                      {settings.address}
                    </address>
                  </div>
                </div>

                <div className="flex gap-6">
                  <div className="bg-brand-green/10 p-4 rounded-2xl text-brand-green shrink-0">
                    <Phone size={24} />
                  </div>
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-bold text-lg mb-2">Call Us</h4>
                      <p className="text-neutral-600">Primary: +91 {settings.whatsappNumber}</p>
                    </div>
                    <button 
                      onClick={() => openWhatsApp()}
                      className="bg-brand-green text-white px-8 py-3 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-brand-gold transition-colors shadow-lg shadow-brand-green/10"
                    >
                      WhatsApp Us
                    </button>
                  </div>
                </div>

                <div className="flex gap-6">
                  <div className="bg-brand-green/10 p-4 rounded-2xl text-brand-green shrink-0">
                    <Clock size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg mb-2">Business Hours</h4>
                    <p className="text-neutral-600">Mon - Sat: 10:00 AM - 08:00 PM</p>
                    <p className="text-brand-gold font-medium text-sm mt-1">Friday: 10:30 AM - 12:30 PM, 03:00 PM - 08:00 PM</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-gold">Visit Our Studio</h3>
                <span className="bg-brand-green/5 px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest text-brand-green">Interactive Map</span>
              </div>
              
              <div className="w-full h-[400px] rounded-3xl overflow-hidden shadow-2xl shadow-brand-green/10 border border-brand-green/5 relative group cursor-pointer">
                {settings.address && (
                  <iframe 
                    width="100%" 
                    height="100%" 
                    style={{ border: 0 }} 
                    loading="lazy" 
                    allowFullScreen 
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://www.google.com/maps?q=${encodeURIComponent(settings.address)}&output=embed`}
                    className="grayscale hover:grayscale-0 transition-all duration-700"
                  ></iframe>
                )}

                <div 
                  onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`, '_blank')}
                  className="absolute bottom-4 left-4 right-4 bg-white/90 backdrop-blur-md p-4 rounded-2xl flex items-center justify-between cursor-pointer border border-brand-gold/20 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <div className="flex flex-col">
                    <span className="text-[8px] font-black uppercase tracking-widest text-brand-gold">Visit Us</span>
                    <span className="text-[10px] font-bold text-brand-green truncate max-w-[150px]">{settings.address}</span>
                  </div>
                  <button className="bg-brand-green text-white px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors shrink-0">
                    Directions
                  </button>
                </div>
              </div>


            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 bg-white border-t border-brand-green/10 px-6 md:px-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8 text-center md:text-left">
          <div className="flex flex-col items-center gap-2">
            <a 
              href={`https://wa.me/917385852596?text=${encodeURIComponent('Hi Maaz, I also want to build a website with you.\n\nProject Reference: UMAR PREMIUM STUDIO\n\nMy Name:\nBusiness Type:')}`}
              target="_blank"
              rel="noreferrer"
              className="text-[10px] font-black uppercase tracking-[0.3em] text-brand-gold hover:scale-110 transition-transform group"
            >
              Website Created by <span className="underline underline-offset-4 group-hover:text-brand-green transition-colors">Maaz Shaikh</span>
            </a>
          </div>

          <div className="flex items-center gap-6">
             <a 
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`} 
              target="_blank" 
              rel="noreferrer" 
              className="text-brand-gold text-spacing-wide hover:underline underline-offset-4"
             >
              View on Map
             </a>
             <div className="w-px h-4 bg-brand-green/10"></div>
             <p className="text-neutral-600 text-[10px] tracking-widest uppercase">© 2026 Umar Premium Studio</p>
          </div>
        </div>
      </footer>

      {/* Hidden Admin Interface */}
      <AnimatePresence>
        {isAdminOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="bg-brand-green p-6 text-white flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <Lock size={20} />
                  <h2 className="text-xl font-bold font-sans uppercase tracking-widest text-[14px]">Admin Portal</h2>
                </div>
                <button 
                  onClick={() => { 
                    setIsAdminOpen(false); 
                    setLoginPass('');
                    handleLogout(); // Auto-logout when closing
                  }}
                  className="hover:rotate-90 transition-transform"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="p-8">
                {!user ? (
                  <form onSubmit={handleLogin} className="space-y-6">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">Admin ID / Email</label>
                      <input 
                        type="text" 
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="w-full px-4 py-3 bg-neutral-100 rounded-xl border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-brand-gold transition-all"
                        placeholder="e.g. saumam"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">Password</label>
                      <input 
                        type="password" 
                        value={loginPass}
                        onChange={(e) => setLoginPass(e.target.value)}
                        className="w-full px-4 py-3 bg-neutral-100 rounded-xl border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-brand-gold transition-all"
                        placeholder="Enter Password"
                        required
                      />
                    </div>
                    {loginError && <p className="text-red-500 text-[10px] font-bold uppercase">{loginError}</p>}
                    <button 
                      type="submit"
                      disabled={isLoggingIn}
                      className="w-full bg-brand-green text-white py-4 rounded-xl font-bold shadow-lg shadow-brand-green/20 hover:scale-[1.02] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isLoggingIn ? (
                        <>
                          <motion.div 
                            animate={{ rotate: 360 }}
                            transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                            className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                          />
                          Logging in...
                        </>
                      ) : 'Secure Login'}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-brand-gold/10 rounded-full flex items-center justify-center text-brand-gold">
                           <Users size={16} />
                        </div>
                        <div>
                          <p className="text-[8px] font-black uppercase tracking-widest text-neutral-400">Authenticated Admin</p>
                          <span className="text-[10px] font-bold text-brand-green truncate max-w-[200px]">{user.email}</span>
                        </div>
                      </div>
                      <button onClick={handleLogout} className="p-2 text-red-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                        <LogOut size={18} />
                      </button>
                    </div>
                    {/* Tabs */}
                    <div className="flex border-b border-neutral-100">
                      <button 
                        onClick={() => setActiveAdminTab('settings')}
                        className={`flex-1 py-3 text-[10px] font-black uppercase tracking-[0.2em] transition-all border-b-2 ${activeAdminTab === 'settings' ? 'border-brand-gold text-brand-gold' : 'border-transparent text-neutral-400'}`}
                      >
                        General Settings
                      </button>
                      <button 
                        onClick={() => setActiveAdminTab('products')}
                        className={`flex-1 py-3 text-[10px] font-black uppercase tracking-[0.2em] transition-all border-b-2 ${activeAdminTab === 'products' ? 'border-brand-gold text-brand-gold' : 'border-transparent text-neutral-400'}`}
                      >
                        Add Products
                      </button>
                    </div>

                    <div className="max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar pt-4">
                      {activeAdminTab === 'settings' ? (
                        <div className="space-y-6">
                          {/* Business Info Section */}
                          <div className="p-6 bg-brand-green/5 rounded-2xl border border-brand-green/10 space-y-6">
                            <div className="flex items-center justify-between">
                              <h4 className="text-[10px] font-black uppercase tracking-widest text-brand-gold">Studio Information</h4>
                              <Settings size={14} className="text-brand-gold" />
                            </div>

                            <div className="space-y-4">
                              <div>
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-2">WhatsApp Number (eg: 9130157512)</label>
                                <input 
                                  type="text" 
                                  value={settings.whatsappNumber}
                                  onChange={(e) => setSettings(prev => ({ ...prev, whatsappNumber: e.target.value }))}
                                  className="w-full px-4 py-3 bg-white rounded-xl border border-neutral-100 focus:outline-none focus:ring-1 focus:ring-brand-gold transition-all text-sm"
                                  placeholder="Phone number without symbols"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-2">Full Studio Address</label>
                                <textarea 
                                  value={settings.address}
                                  onChange={(e) => setSettings(prev => ({ ...prev, address: e.target.value }))}
                                  className="w-full px-4 py-3 bg-white rounded-xl border border-neutral-100 focus:outline-none focus:ring-1 focus:ring-brand-gold transition-all text-sm min-h-[100px]"
                                  placeholder="Enter full address for Google Maps"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Pricing Section */}
                          <div className="p-6 bg-brand-green/5 rounded-2xl border border-brand-green/10 space-y-6">
                            <div className="flex items-center justify-between">
                              <h4 className="text-[10px] font-black uppercase tracking-widest text-brand-gold">Service Pricing (₹)</h4>
                              <Star size={14} className="text-brand-gold" />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="block text-[8px] font-black uppercase tracking-widest text-neutral-400 mb-2">Custom Stitching</label>
                                <input 
                                  type="number" 
                                  value={isNaN(settings.priceCustom) ? '' : settings.priceCustom}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value);
                                    setSettings({ ...settings, priceCustom: isNaN(val) ? 0 : val });
                                  }}
                                  className="w-full px-4 py-3 bg-white rounded-xl border border-neutral-100 text-sm font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[8px] font-black uppercase tracking-widest text-neutral-400 mb-2">Ready-made</label>
                                <input 
                                  type="number" 
                                  value={isNaN(settings.priceReadyMade) ? '' : settings.priceReadyMade}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value);
                                    setSettings({ ...settings, priceReadyMade: isNaN(val) ? 0 : val });
                                  }}
                                  className="w-full px-4 py-3 bg-white rounded-xl border border-neutral-100 text-sm font-bold"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Security Section Info */}
                          <div className="p-6 bg-brand-green/5 rounded-2xl border border-brand-green/10 space-y-4">
                            <div className="flex items-center justify-between">
                              <h4 className="text-[10px] font-black uppercase tracking-widest text-brand-gold">Security Information</h4>
                              <Lock size={14} className="text-brand-gold" />
                            </div>
                            <p className="text-[10px] text-brand-green/60 leading-relaxed italic">
                              Authentication is managed via Firebase. To change login credentials, please use the Firebase Console.
                            </p>
                          </div>

                          {/* Hero Background Image */}
                          <div className="pt-6 border-t border-neutral-100">
                            <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-gold mb-6">Hero Background Image</h3>
                            <div className="space-y-4">
                              <div className="aspect-video rounded-xl bg-neutral-100 overflow-hidden relative group border-2 border-dashed border-brand-gold/20 flex items-center justify-center">
                                {settings.heroBgImage ? (
                                  <img src={settings.heroBgImage} className="w-full h-full object-cover" />
                                ) : (
                                  <div className="text-brand-gold/40 text-center p-4">
                                    <ShoppingBag className="mx-auto mb-2 opacity-20" size={32} />
                                    <p className="text-[10px] font-bold uppercase tracking-widest">No Image Set</p>
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <input 
                                    type="file" 
                                    accept="image/*"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        try {
                                          const url = await uploadFile(file, 'hero');
                                          saveSettingsToFirebase({ heroBgImage: url });
                                        } catch (err) {
                                          console.error(err);
                                        }
                                      }
                                    }}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                  />
                                  <span className="text-[10px] font-bold text-white uppercase tracking-widest pointer-events-none">Change Hero Image</span>
                                </div>
                              </div>
                              <input 
                                type="text" 
                                value={settings.heroBgImage}
                                placeholder="Hero Background Image URL"
                                onChange={(e) => setSettings({ ...settings, heroBgImage: e.target.value })}
                                className="w-full px-4 py-3 bg-neutral-50 rounded-xl border border-neutral-200 text-[10px] font-mono"
                              />
                            </div>
                          </div>

                          {/* Service Plans Management */}
                          <div className="pt-6 border-t border-neutral-100">
                            <div className="flex items-center justify-between mb-6">
                              <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-gold">Service Plans (01-03)</h3>
                              <button 
                                onClick={async () => {
                                  try {
                                    for (const plan of settings.servicePlans) {
                                      await setDoc(doc(db, 'servicePlans', plan.id), plan);
                                    }
                                    alert('All service cards updated successfully!');
                                  } catch (err) {
                                    console.error(err);
                                    alert('Failed to save some cards. Check permissions.');
                                  }
                                }}
                                className="text-[8px] font-black uppercase tracking-widest bg-brand-gold text-brand-green px-3 py-1 rounded-full hover:bg-brand-green hover:text-white transition-all shadow-sm"
                              >
                                Save All Cards
                              </button>
                            </div>
                            <div className="space-y-6">
                              {settings.servicePlans.map((plan, i) => (
                                <div key={plan.id} className="p-4 bg-neutral-50 rounded-2xl border border-neutral-200">
                                  <div className="flex gap-4">
                                    <div className="w-24 h-24 rounded-xl bg-neutral-200 overflow-hidden relative group shrink-0">
                                      {plan.image && <img src={plan.image} className="w-full h-full object-cover" />}
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <input 
                                          type="file" 
                                          accept="image/*"
                                          onChange={async (e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                              try {
                                                const url = await uploadFile(file, 'services');
                                                const newPlans = [...settings.servicePlans];
                                                newPlans[i] = { ...plan, image: url };
                                                setSettings(prev => ({ ...prev, servicePlans: newPlans }));
                                                // Sync individual plan back to Firestore
                                                await setDoc(doc(db, 'servicePlans', plan.id), newPlans[i]);
                                              } catch (err) {
                                                console.error(err);
                                              }
                                            }
                                          }}
                                          className="absolute inset-0 opacity-0 cursor-pointer"
                                        />
                                        <span className="text-[8px] font-bold text-white uppercase tracking-tighter">Change</span>
                                      </div>
                                    </div>
                                    <div className="flex-1 space-y-2">
                                      <input 
                                        type="text" 
                                        value={plan.title}
                                        onChange={(e) => {
                                          const newPlans = [...settings.servicePlans];
                                          newPlans[i] = { ...plan, title: e.target.value };
                                          setSettings({ ...settings, servicePlans: newPlans });
                                        }}
                                        className="w-full px-3 py-1 bg-white rounded border border-neutral-100 text-xs font-bold"
                                      />
                                      <textarea 
                                        value={plan.desc}
                                        onChange={(e) => {
                                          const newPlans = [...settings.servicePlans];
                                          newPlans[i] = { ...plan, desc: e.target.value };
                                          setSettings({ ...settings, servicePlans: newPlans });
                                        }}
                                        className="w-full px-3 py-1 bg-white rounded border border-neutral-100 text-[10px] h-12"
                                      />
                                      <input 
                                        type="text" 
                                        value={plan.price}
                                        onChange={(e) => {
                                          const newPlans = [...settings.servicePlans];
                                          newPlans[i] = { ...plan, price: e.target.value };
                                          setSettings({ ...settings, servicePlans: newPlans });
                                        }}
                                        className="w-full px-3 py-1 bg-white rounded border border-neutral-100 text-[10px] font-bold text-brand-gold"
                                      />
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Gallery Management Group */}
                          <div className="pt-6 border-t border-neutral-100">
                            <h3 className="text-[10px] font-black uppercase tracking-widest text-brand-gold mb-6">Gallery Workshop Photos (4 total)</h3>
                            <div className="grid grid-cols-2 gap-4">
                              {settings.galleryImages.map((img, i) => (
                                <div key={i} className="space-y-2">
                                  <div className="aspect-video rounded-xl bg-neutral-100 overflow-hidden relative group">
                                    {img && <img src={img} className="w-full h-full object-cover" />}
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <input 
                                          type="file" 
                                          accept="image/*"
                                          onChange={async (e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                              try {
                                                const url = await uploadFile(file, 'gallery');
                                                const newGallery = [...settings.galleryImages];
                                                newGallery[i] = url;
                                                saveSettingsToFirebase({ galleryImages: newGallery });
                                              } catch (err) {
                                                console.error(err);
                                              }
                                            }
                                          }}
                                          className="absolute inset-0 opacity-0 cursor-pointer"
                                        />
                                      <span className="text-[10px] font-bold text-white uppercase tracking-widest pointer-events-none">Change Photo {i + 1}</span>
                                    </div>
                                  </div>
                                  <input 
                                    type="text" 
                                    value={img}
                                    placeholder="Image URL"
                                    onChange={(e) => {
                                      const newGallery = [...settings.galleryImages];
                                      newGallery[i] = e.target.value;
                                      setSettings({ ...settings, galleryImages: newGallery });
                                    }}
                                    className="w-full px-3 py-2 bg-neutral-100 rounded-lg text-[9px] font-mono focus:outline-none"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-8">
                          {/* Add New Product Form */}
                          <div className="p-6 bg-brand-cream border border-brand-gold/20 rounded-2xl">
                            <h3 className="text-xs font-black uppercase tracking-widest mb-6 border-b border-brand-gold/10 pb-4">Add New Item to Collection</h3>
                            
                            <div className="space-y-4">
                              <div className="flex flex-col items-center justify-center border-2 border-dashed border-brand-gold/30 rounded-2xl p-6 bg-white relative group">
                                {newProdImage ? (
                                  <div className="relative w-full aspect-video overflow-hidden rounded-xl">
                                    <img src={newProdImage} className="w-full h-full object-contain" />
                                    <button 
                                      onClick={() => setNewProdImage(null)}
                                      className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full shadow-lg"
                                    >
                                      <X size={16} />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="text-center">
                                    <div className="bg-brand-gold/10 p-4 rounded-full mx-auto mb-4 text-brand-gold w-fit">
                                      <ShoppingBag size={32} />
                                    </div>
                                    <p className="text-[10px] uppercase font-black tracking-widest text-brand-gold mb-4">Click to Upload or Snap</p>
                                    <input 
                                      type="file" 
                                      accept="image/*"
                                      capture="environment" // Hint for mobile to open camera
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          try {
                                            const url = await uploadFile(file, 'products');
                                            setNewProdImage(url);
                                          } catch (err) {
                                            console.error(err);
                                          }
                                        }
                                      }}
                                      className="absolute inset-0 opacity-0 cursor-pointer"
                                    />
                                  </div>
                                )}
                              </div>

                              <input 
                                type="text" 
                                placeholder="Product Name"
                                value={newProdName}
                                onChange={(e) => setNewProdName(e.target.value)}
                                className="w-full px-4 py-3 bg-white rounded-xl border border-neutral-200"
                              />
                              <input 
                                type="number" 
                                placeholder="Price (₹)"
                                value={newProdPrice}
                                onChange={(e) => setNewProdPrice(e.target.value)}
                                className="w-full px-4 py-3 bg-white rounded-xl border border-neutral-200"
                              />
                              <button 
                                onClick={addProduct}
                                disabled={!newProdName || !newProdPrice || !newProdImage}
                                className="w-full bg-brand-green text-brand-cream py-4 rounded-xl font-black uppercase text-[10px] tracking-[0.3em] shadow-xl disabled:opacity-50 disabled:grayscale transition-all hover:bg-brand-green-light"
                              >
                                Add to Main Store
                              </button>
                            </div>
                          </div>

                          {/* Existing Products List */}
                          <div className="space-y-4">
                            <h3 className="text-[10px] font-black uppercase tracking-widest text-neutral-400">Current Catalog ({settings.products.length})</h3>
                            {settings.products.map((p, i) => (
                              <div key={p.id} className="flex flex-col gap-3 p-4 bg-white border border-neutral-100 rounded-xl relative group">
                                <div className="flex items-center gap-4">
                                  <div className="w-16 h-16 rounded-lg bg-neutral-100 overflow-hidden relative group/img">
                                    {p.image && <img src={p.image} className="w-full h-full object-cover" />}
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                                      <input 
                                        type="file" 
                                        accept="image/*"
                                        onChange={async (e) => {
                                          const file = e.target.files?.[0];
                                          if (file) {
                                            try {
                                              const url = await uploadFile(file, 'products');
                                              await setDoc(doc(db, 'products', p.id), { ...p, image: url }, { merge: true });
                                            } catch (err) {
                                              console.error(err);
                                            }
                                          }
                                        }}
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                      />
                                      <span className="text-[8px] font-bold text-white uppercase tracking-tighter pointer-events-none">Edit</span>
                                    </div>
                                  </div>
                                  <div className="flex-1 space-y-2">
                                    <input 
                                      type="text" 
                                      value={p.name}
                                      onChange={(e) => {
                                        const newProducts = [...settings.products];
                                        newProducts[i] = { ...p, name: e.target.value };
                                        setSettings({ ...settings, products: newProducts });
                                      }}
                                      className="w-full px-3 py-1.5 bg-neutral-50 rounded-lg text-xs font-bold border border-transparent focus:border-brand-gold focus:outline-none"
                                    />
                                    <div className="flex items-center gap-2">
                                      <div className="relative flex-1">
                                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-brand-gold">₹</span>
                                        <input 
                                          type="number" 
                                          value={p.price}
                                          onChange={(e) => {
                                            const newProducts = [...settings.products];
                                            newProducts[i] = { ...p, price: Number(e.target.value) };
                                            setSettings({ ...settings, products: newProducts });
                                          }}
                                          className="w-full pl-6 pr-3 py-1.5 bg-neutral-50 rounded-lg text-xs font-bold border border-transparent focus:border-brand-gold focus:outline-none"
                                        />
                                      </div>
                                      <button 
                                        onClick={() => deleteProduct(p.id)}
                                        className="p-2 text-red-300 hover:text-red-500 transition-colors"
                                      >
                                        <Trash2 size={16} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-6 border-t border-neutral-100">
                       <button 
                        onClick={() => {
                          setIsAdminOpen(false);
                          setLoginPass('');
                          handleLogout(); // Auto-logout when closing
                        }}
                        className="w-full bg-brand-gold text-white py-4 rounded-xl font-bold shadow-lg shadow-brand-gold/20 hover:scale-[1.02] transition-all"
                      >
                        Close Portal & Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f1f1;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #D4AF37;
          border-radius: 10px;
        }
        html {
          scroll-behavior: smooth;
        }
      `}</style>
    </div>
  );
}
