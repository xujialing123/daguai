/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Zap, 
  Heart, 
  Brain, 
  Trophy, 
  User, 
  ArrowRight, 
  CheckCircle2, 
  XCircle, 
  Gamepad2,
  Sword,
  Target,
  Award,
  Crown,
  Glasses
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { INITIAL_BOSSES, Boss, UserStats } from './constants';
import { fetchRiddle } from './services/geminiService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [user, setUser] = useState<UserStats | null>(null);
  const [userName, setUserName] = useState('');
  const [bosses, setBosses] = useState<Boss[]>(INITIAL_BOSSES);
  const [leaderboard, setLeaderboard] = useState<UserStats[]>([]);
  const [activeRiddle, setActiveRiddle] = useState<{question: string, answer: string, explanation: string} | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState<{ correct: boolean, message: string } | null>(null);
  const [selectedBossId, setSelectedBossId] = useState<string | null>(null);
  const [isLoadingRiddle, setIsLoadingRiddle] = useState(false);
  const [view, setView] = useState<'lobby' | 'riddle' | 'leaderboard'>('lobby');

  // Initialize data from localStorage
  useEffect(() => {
    const savedUser = localStorage.getItem('riddle_boss_user');
    const savedBosses = localStorage.getItem('riddle_boss_state');
    const savedLeaderboard = localStorage.getItem('riddle_boss_leaderboard');

    if (savedUser) setUser(JSON.parse(savedUser));
    if (savedBosses) setBosses(JSON.parse(savedBosses));
    if (savedLeaderboard) setLeaderboard(JSON.parse(savedLeaderboard));
  }, []);

  // Save to localStorage
  useEffect(() => {
    if (user) localStorage.setItem('riddle_boss_user', JSON.stringify(user));
    localStorage.setItem('riddle_boss_state', JSON.stringify(bosses));
    localStorage.setItem('riddle_boss_leaderboard', JSON.stringify(leaderboard));
  }, [user, bosses, leaderboard]);

  const handleStart = () => {
    if (!userName.trim()) return;
    const newUser: UserStats = {
      id: Math.random().toString(36).substr(2, 9),
      name: userName,
      totalDamage: 0,
      damageByBoss: {},
      titles: []
    };
    setUser(newUser);
    // Add to leaderboard if not present
    setLeaderboard(prev => [...prev, newUser]);
  };

  const startChallenge = async () => {
    setIsLoadingRiddle(true);
    const riddle = await fetchRiddle();
    setActiveRiddle(riddle);
    setIsLoadingRiddle(false);
    setView('riddle');
  };

  const submitAnswer = () => {
    if (!activeRiddle) return;
    
    // Simple normalization for basic string matching
    const norm = (s: string) => s.toLowerCase().replace(/\s/g, '').replace(/[\u3002\uff0c\uff1f\uff01]/g, '');
    const isCorrect = norm(userAnswer).includes(norm(activeRiddle.answer)) || norm(activeRiddle.answer).includes(norm(userAnswer));

    if (isCorrect) {
      setFeedback({ correct: true, message: `正确！答案是：${activeRiddle.answer}。${activeRiddle.explanation}` });
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    } else {
      setFeedback({ correct: false, message: `可惜，回答错误。再试一次吧！` });
    }
  };

  const applyDamage = (bossId: string) => {
    if (!user || !feedback?.correct) return;

    // Use current user for up-to-date damage info
    setUser(prev => {
      if (!prev) return null;
      const currentBossDamage = prev.damageByBoss[bossId] || 0;
      
      // Calculate total damage from all users BEFORE this hit to check boss status
      const totalGlobalDamagePrior = leaderboard.reduce((acc, u) => acc + (u.damageByBoss[bossId] || 0), 0);
      const boss = INITIAL_BOSSES.find(b => b.id === bossId);
      
      if (!boss || totalGlobalDamagePrior >= boss.maxHp) return prev;

      const newDamage = currentBossDamage + 1;
      const updatedUser = {
        ...prev,
        totalDamage: prev.totalDamage + 1,
        damageByBoss: { ...prev.damageByBoss, [bossId]: newDamage }
      };
      
      // Check if this hit defeats the boss (or if it's already defeated globally)
      const totalGlobalDamageAfter = totalGlobalDamagePrior + 1;
      if (totalGlobalDamageAfter >= boss.maxHp) {
        handleBossDefeat(boss);
        // Ensure titles are updated in the user object
        if (!updatedUser.titles.includes(boss.title)) {
          updatedUser.titles = [...updatedUser.titles, boss.title];
        }
      }

      // Update leaderboard state immediately
      setLeaderboard(lb => lb.map(u => u.id === prev.id ? updatedUser : u));
      
      return updatedUser;
    });

    setFeedback(null);
    setUserAnswer('');
    setActiveRiddle(null);
    setView('lobby');
  };

  // Helper to get calculated boss HP based on leaderboard
  const getBossHP = useCallback((bossId: string) => {
    const boss = INITIAL_BOSSES.find(b => b.id === bossId);
    if (!boss) return 0;
    const totalDamage = leaderboard.reduce((acc, u) => acc + (u.damageByBoss[bossId] || 0), 0);
    return Math.max(0, boss.maxHp - totalDamage);
  }, [leaderboard]);

  const handleBossDefeat = (boss: Boss) => {
    confetti({
      particleCount: 150,
      spread: 100,
      origin: { y: 0.3 },
      colors: ['#ff0000', '#00ff00', '#0000ff']
    });

    setUser(prev => {
      if (!prev) return null;
      const updatedTitles = prev.titles.includes(boss.title) 
        ? prev.titles 
        : [...prev.titles, boss.title];
      
      const updatedUser = {
        ...prev,
        titles: updatedTitles
      };

      // Ensure leaderboard is sync'd with the new title
      setLeaderboard(lb => lb.map(u => u.id === prev.id ? updatedUser : u));
      
      return updatedUser;
    });
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-neutral-900 rounded-3xl shadow-2xl p-8 border border-neutral-800 red-glow"
        >
          <div className="flex justify-center mb-6">
            <div className="p-4 bg-red-950/30 rounded-2xl border border-red-900/50">
              <Gamepad2 className="w-12 h-12 text-red-500" />
            </div>
          </div>
          <h1 className="text-3xl font-black text-center text-white mb-2 tracking-tight">脑筋急转弯</h1>
          <p className="text-neutral-500 text-center mb-8">三巨头 Boss 正在等你挑战</p>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-2 ml-1 uppercase tracking-wider">勇者代号</label>
              <input 
                type="text" 
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="例如：黑夜行者"
                className="w-full px-4 py-4 rounded-xl bg-neutral-800 border border-neutral-700 text-white placeholder-neutral-600 focus:ring-2 focus:ring-red-600 focus:border-transparent outline-none transition-all"
              />
            </div>
            <button 
              onClick={handleStart}
              className="w-full bg-red-600 text-white font-bold py-4 rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-900/20 flex items-center justify-center gap-2 active:scale-95"
            >
              进入战场 <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white selection:bg-red-500 selection:text-white">
      {/* Header */}
      <header className="bg-neutral-900/80 backdrop-blur-md border-b border-neutral-800 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-18 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-600/20">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <span className="font-black text-xl tracking-tighter uppercase">Riddle Boss</span>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
              <span className="text-[10px] text-neutral-500 uppercase font-black tracking-widest">Active Warrior</span>
              <span className="text-sm font-bold text-red-500">{user.name}</span>
            </div>
            <button 
              onClick={() => setView('leaderboard')}
              className="p-2.5 bg-neutral-800 hover:bg-neutral-700 rounded-xl transition-all border border-neutral-700 group"
            >
              <Trophy className="w-6 h-6 text-amber-500 group-hover:scale-110 transition-transform" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 md:p-8">
        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-neutral-900 p-6 rounded-2xl shadow-sm border border-neutral-800 flex items-center gap-4 transition-transform hover:scale-[1.02]">
            <div className="p-3 bg-red-950/20 rounded-xl border border-red-900/30">
              <Sword className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <p className="text-[10px] text-neutral-500 uppercase tracking-widest font-black">暴击总量</p>
              <p className="text-2xl font-black text-white">{user.totalDamage}</p>
            </div>
          </div>
          <div className="bg-neutral-900 p-6 rounded-2xl shadow-sm border border-neutral-800 flex items-center gap-4 transition-transform hover:scale-[1.02]">
            <div className="p-3 bg-neutral-800 rounded-xl border border-neutral-700">
              <Award className="w-6 h-6 text-red-400" />
            </div>
            <div className="flex-1">
              <p className="text-[10px] text-neutral-500 uppercase tracking-widest font-black">荣誉勋章 ({user.titles.length}/3)</p>
              <div className="flex flex-wrap gap-1 mt-2">
                {user.titles.length > 0 ? user.titles.map((t, i) => (
                  <span key={i} className="text-[10px] px-2.5 py-1 bg-red-900/30 text-red-400 border border-red-800/50 rounded-full font-black uppercase tracking-tighter">{t}</span>
                )) : <span className="text-sm text-neutral-600 font-medium italic">尚未获得勋章</span>}
              </div>
            </div>
          </div>
          <button 
            onClick={startChallenge}
            disabled={isLoadingRiddle}
            className="bg-red-600 text-white rounded-2xl shadow-xl shadow-red-900/20 p-6 flex items-center justify-center gap-3 hover:bg-red-500 transition-all active:scale-95 disabled:opacity-50 group border border-red-400/20"
          >
            {isLoadingRiddle ? (
              <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <Target className="w-6 h-6 group-hover:rotate-45 transition-transform" />
                <span className="text-xl font-black uppercase tracking-tight">开启智核挑战</span>
              </>
            )}
          </button>
        </div>

        {/* Boss Grid */}
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-black text-white flex items-center gap-3 uppercase tracking-tighter">
            <Crown className="w-8 h-8 text-red-600" />
            全服三大 Boss
          </h2>
          <div className="h-px flex-1 bg-neutral-800 mx-6 hidden sm:block opacity-50" />
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {bosses.map((boss) => {
            const currentHp = getBossHP(boss.id);
            return (
              <motion.div 
                key={boss.id}
                whileHover={{ y: -8 }}
                className={cn(
                  "group bg-neutral-900 rounded-3xl overflow-hidden border transition-all duration-300",
                  currentHp === 0 
                    ? "border-green-900/30 opacity-60" 
                    : "border-neutral-800 hover:border-red-900/50 hover:shadow-2xl hover:shadow-red-900/10"
                )}
              >
                <div className={cn(
                  "h-52 flex items-center justify-center border-b transition-colors relative overflow-hidden",
                  boss.id === 'high-energy' ? "bg-yellow-950/10" : 
                  boss.id === 'high-eq' ? "bg-red-950/10" : "bg-blue-950/10"
                )}>
                  {/* Character Image */}
                  <div className="relative z-10 w-full h-full flex items-center justify-center p-4">
                    <img 
                      src={boss.image} 
                      alt={boss.name}
                      className={cn(
                        "max-w-full max-h-full object-contain transition-transform duration-500 group-hover:scale-110",
                        currentHp === 0 && "grayscale sepia"
                      )}
                      onError={(e) => {
                        // Fallback to icon if image fails
                        e.currentTarget.style.display = 'none';
                        e.currentTarget.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
                      }}
                    />
                    <div className="fallback-icon hidden">
                      {boss.id === 'high-energy' && <Zap className="w-24 h-24 text-yellow-500 animate-pulse drop-shadow-[0_0_15px_rgba(234,179,8,0.3)]" />}
                      {boss.id === 'high-eq' && <Heart className="w-24 h-24 text-red-500 transition-transform group-hover:scale-110 drop-shadow-[0_0_15px_rgba(239,68,68,0.3)]" />}
                      {boss.id === 'high-intelligence' && (
                        <div className="relative">
                          <Brain className="w-24 h-24 text-blue-500 drop-shadow-[0_0_15px_rgba(59,130,246,0.3)]" />
                          <Glasses className="w-12 h-12 text-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-30" />
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Visual Flair */}
                  <div className="absolute inset-0 opacity-10 flex items-center justify-center pointer-events-none">
                    {boss.id === 'high-energy' && <div className="w-32 h-32 border-4 border-yellow-400 rounded-full animate-ping" />}
                    {boss.id === 'high-eq' && <div className="w-32 h-32 border-4 border-red-400 rounded-full blur-xl" />}
                    {boss.id === 'high-intelligence' && <div className="w-40 h-40 border-2 border-blue-400 rounded-lg rotate-45" />}
                  </div>

                  <div className="absolute bottom-4 right-4 text-[10px] font-black uppercase tracking-widest text-neutral-600">Level 99</div>
                </div>
                
                <div className="p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-xl font-black text-white group-hover:text-red-500 transition-colors uppercase tracking-tight">{boss.name}</h3>
                    <span className="text-xs font-black px-2 py-1 bg-neutral-800 text-neutral-400 rounded-md border border-neutral-700">{currentHp}/{boss.maxHp} HP</span>
                  </div>
                  <p className="text-sm text-neutral-500 mb-6 line-clamp-2 h-10 leading-relaxed">{boss.description}</p>
                  
                  {/* HP Bar */}
                  <div className="h-2 bg-neutral-800 rounded-full mb-6 overflow-hidden">
                    <motion.div 
                      initial={{ width: `${((currentHp + 1) / boss.maxHp) * 100}%` }}
                      animate={{ width: `${(currentHp / boss.maxHp) * 100}%` }}
                      className={cn(
                        "h-full rounded-full transition-all duration-700",
                        currentHp > 10 ? "bg-red-600" : currentHp > 5 ? "bg-orange-600" : "bg-red-900"
                      )}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <div className="w-5 h-5 bg-neutral-800 rounded-full flex items-center justify-center border border-neutral-700">
                        <User className="w-3 h-3 text-neutral-500" />
                      </div>
                      <span className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest">Damage: {user.damageByBoss[boss.id] || 0}</span>
                    </div>
                    {currentHp === 0 && (
                      <div className="flex items-center gap-1.5 text-green-500">
                        <CheckCircle2 className="w-4 h-4" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Defeated</span>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      </main>

      {/* Riddle Overlay */}
      <AnimatePresence>
        {view === 'riddle' && activeRiddle && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-neutral-900 w-full max-w-2xl rounded-[2.5rem] p-10 border border-neutral-800 shadow-[0_0_100px_rgba(220,38,38,0.15)] relative overflow-hidden"
            >
              {/* Question */}
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-10">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                    <span className="px-3 py-1 bg-red-950/40 text-red-400 border border-red-900/50 rounded-full text-[10px] font-black uppercase tracking-widest">Terminal Challenge</span>
                  </div>
                  <button onClick={() => setView('lobby')} className="text-neutral-600 hover:text-white transition-colors">
                    <XCircle className="w-8 h-8" />
                  </button>
                </div>
                
                <div className="space-y-4 mb-12">
                  <span className="text-neutral-500 font-black uppercase text-xs tracking-widest">Transmission // Question</span>
                  <h2 className="text-3xl md:text-4xl font-black text-white leading-tight">
                    {activeRiddle.question}
                  </h2>
                </div>

                {!feedback ? (
                  <div className="space-y-4">
                    <div className="relative">
                      <input 
                        autoFocus
                        type="text" 
                        value={userAnswer}
                        onChange={(e) => setUserAnswer(e.target.value)}
                        placeholder="在此输入你的破解方案..."
                        className="w-full bg-black/50 px-8 py-6 rounded-2xl border-2 border-neutral-800 focus:border-red-600 focus:bg-black outline-none transition-all text-xl font-bold text-white placeholder-neutral-700"
                        onKeyDown={(e) => e.key === 'Enter' && submitAnswer()}
                      />
                    </div>
                    <button 
                      onClick={submitAnswer}
                      className="w-full bg-red-600 text-white font-black py-6 rounded-2xl text-xl shadow-lg shadow-red-950 transition-all flex items-center justify-center gap-3 hover:bg-red-500 active:scale-[0.98] uppercase tracking-tight"
                    >
                      <Zap className="w-6 h-6" /> 执行破解
                    </button>
                  </div>
                ) : (
                  <div className={cn(
                    "p-8 rounded-[2rem] mb-8 border transition-all",
                    feedback.correct ? "bg-green-950/20 border-green-900/50" : "bg-red-950/20 border-red-900/50"
                  )}>
                    <p className={cn(
                      "text-xl font-black mb-6 flex items-center gap-3",
                      feedback.correct ? "text-green-400" : "text-red-400"
                    )}>
                      {feedback.correct ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
                      {feedback.correct ? "破解成功" : "破解失败"}
                    </p>
                    
                    <p className="text-lg text-neutral-300 font-medium mb-8 leading-relaxed italic">
                      {feedback.message}
                    </p>
                    
                    {feedback.correct ? (
                      <div className="space-y-6">
                        <div className="flex items-center gap-4">
                          <div className="h-px flex-1 bg-green-900/30" />
                          <p className="text-xs text-green-400/70 font-black uppercase tracking-widest">选择打击目标</p>
                          <div className="h-px flex-1 bg-green-900/30" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {bosses.map(boss => {
                            const currentHp = getBossHP(boss.id);
                            return (
                              <button 
                                key={boss.id}
                                disabled={currentHp === 0}
                                onClick={() => applyDamage(boss.id)}
                                className={cn(
                                  "flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all",
                                  currentHp === 0 
                                    ? "bg-neutral-950/50 border-neutral-900 opacity-20 cursor-not-allowed" 
                                    : "bg-black border-neutral-800 hover:border-red-600 hover:shadow-lg hover:shadow-red-600/20 group"
                                )}
                              >
                                <img 
                                  src={boss.image} 
                                  alt={boss.name}
                                  className="w-12 h-12 object-contain mb-2 group-hover:scale-110 transition-transform"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    e.currentTarget.parentElement?.querySelector('.fallback-icon-small')?.classList.remove('hidden');
                                  }}
                                />
                                <div className="fallback-icon-small hidden">
                                  {boss.id === 'high-energy' && <Zap className="w-6 h-6 text-yellow-500 mb-2 group-hover:scale-110 transition-transform" />}
                                  {boss.id === 'high-eq' && <Heart className="w-6 h-6 text-red-500 mb-2 group-hover:scale-110 transition-transform" />}
                                  {boss.id === 'high-intelligence' && <Brain className="w-6 h-6 text-blue-500 mb-2 group-hover:scale-110 transition-transform" />}
                                </div>
                                <span className="font-black text-[10px] uppercase tracking-tighter text-white">{boss.name}</span>
                                <div className="mt-2 w-full h-1 bg-neutral-900 rounded-full overflow-hidden">
                                  <div className="h-full bg-red-600" style={{ width: `${(currentHp/boss.maxHp)*100}%` }} />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <button 
                        onClick={() => { setFeedback(null); setUserAnswer(''); }}
                        className="w-full bg-red-600 text-white font-black py-5 rounded-2xl shadow-xl shadow-red-950/20 hover:bg-red-500 transition-all uppercase tracking-widest"
                      >
                        重载破解程序
                      </button>
                    )}
                  </div>
                )}
              </div>
              
              {/* Decorative Background Elements */}
              <div className="absolute -top-24 -right-24 w-72 h-72 bg-red-600/10 rounded-full blur-[100px] pointer-events-none" />
              <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-red-900/10 rounded-full blur-[100px] pointer-events-none" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Leaderboard Overlay */}
      <AnimatePresence>
        {view === 'leaderboard' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4 font-sans"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-neutral-900 w-full max-w-xl rounded-3xl p-10 border border-neutral-800 shadow-2xl relative"
            >
              <div className="flex items-center justify-between mb-10">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-neutral-800 rounded-2xl border border-neutral-700">
                    <Trophy className="w-8 h-8 text-amber-500" />
                  </div>
                  <h2 className="text-3xl font-black text-white uppercase tracking-tighter italic">Hall of Flame</h2>
                </div>
                <button onClick={() => setView('lobby')} className="text-neutral-500 hover:text-white transition-colors">
                  <XCircle className="w-8 h-8" />
                </button>
              </div>

              <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-3 custom-scrollbar">
                {leaderboard.sort((a, b) => b.totalDamage - a.totalDamage).map((player, idx) => (
                  <div 
                    key={player.id}
                    className={cn(
                      "flex items-center justify-between p-5 rounded-2xl border transition-all",
                      player.id === user.id ? "bg-red-950/20 border-red-900/50" : "bg-black border-neutral-800"
                    )}
                  >
                    <div className="flex items-center gap-5">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg skew-x-[-12deg]",
                        idx === 0 ? "bg-amber-500 text-black shadow-[0_0_15px_rgba(245,158,11,0.4)]" :
                        idx === 1 ? "bg-neutral-400 text-black" :
                        idx === 2 ? "bg-orange-700 text-white" : "bg-neutral-800 text-neutral-500"
                      )}>
                        {idx + 1}
                      </div>
                      <div>
                        <p className="font-black text-lg text-white uppercase tracking-tight flex items-center gap-3">
                          {player.name}
                          {player.id === user.id && <span className="text-[10px] bg-red-600 text-white px-2 py-0.5 rounded-md font-black tracking-widest">ME</span>}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {player.titles.map((t, i) => (
                            <span key={i} className="text-[8px] px-1.5 py-0.5 bg-neutral-800 text-neutral-400 rounded-md border border-neutral-700 font-bold uppercase tracking-widest">{t}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-neutral-600 uppercase font-black tracking-widest">Destruction</p>
                      <p className="text-2xl font-black text-white italic">{player.totalDamage}</p>
                      <div className="flex gap-2 justify-end mt-2">
                        {Object.entries(player.damageByBoss).map(([id, dmg]) => {
                          const bossData = INITIAL_BOSSES.find(b => b.id === id);
                          return (
                            <div key={id} className="flex items-center gap-1 opacity-60">
                              <img 
                                src={bossData?.image} 
                                alt={id} 
                                className="w-4 h-4 object-contain"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  e.currentTarget.parentElement?.querySelector('.fallback-mini')?.classList.remove('hidden');
                                }}
                              />
                              <div className="fallback-mini hidden">
                                {id === 'high-energy' && <Zap className="w-3 h-3 text-yellow-500" />}
                                {id === 'high-eq' && <Heart className="w-3 h-3 text-red-500" />}
                                {id === 'high-intelligence' && <Brain className="w-3 h-3 text-blue-500" />}
                              </div>
                              <span className="text-xs font-black text-white">{dmg}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-10 p-5 bg-black/40 rounded-2xl border border-neutral-800/50">
                <p className="text-xs text-neutral-500 text-center font-bold uppercase tracking-[0.2em]">
                  Continuum Synchronized // Local Instance
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
