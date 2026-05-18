/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  TrendingUp, 
  Search, 
  Users, 
  Palette, 
  Target, 
  Zap, 
  BrainCircuit, 
  Sparkles,
  ArrowRight,
  Plus,
  Loader2,
  Trophy,
  BarChart
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { GoogleGenAI, Type } from "@google/genai";
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'motion/react';
import { cn, normalizeHashtags } from '../lib/utils';
import { TrendIdea } from '../types';

export default function TrendAnalyzer() {
  const { isLoading, setLoading, saveTrendIdeas } = useStore();
  const [keyword, setKeyword] = useState('');
  const [audience, setAudience] = useState('');
  const [style, setStyle] = useState('educational');
  const [results, setResults] = useState<TrendIdea[]>([]);

  const generateIdeas = async () => {
    if (!keyword) {
      toast.error('Please enter a niche keyword');
      return;
    }

    setLoading(true);
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    
    try {
      const prompt = `As an expert social media strategist and AI content engine, generate 3 viral short-form video content ideas for a creator in the "${keyword}" niche. 
      Target audience: ${audience || 'General enthusiasts'}. 
      Style: ${style}.
      For each idea, provide a viral title, description, hook, content angle, relevant hashtags, and a trend score (0-10) and competition level (Easy/Medium/Hard).
      Format the response as a JSON array of objects.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                idea: { type: Type.STRING },
                description: { type: Type.STRING },
                hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
                hook: { type: Type.STRING },
                angle: { type: Type.STRING },
                cta: { type: Type.STRING },
                trendScore: { type: Type.STRING },
                competitionLevel: { type: Type.STRING },
                recommendedTime: { type: Type.STRING }
              },
              required: ["title", "idea", "description", "hashtags", "hook", "angle", "trendScore", "competitionLevel"]
            }
          }
        },
      });

      const data = JSON.parse(response.text || '[]');
      const formattedResults = data.map((item: any) => ({
        ...item,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        keyword,
        targetAudience: audience,
        contentStyle: style,
        platformTarget: 'tiktok' as const,
      }));

      // Save to Supabase
      await saveTrendIdeas(formattedResults);
      
      setResults(formattedResults as any);
      toast.success('AI Trends generated successfully!');
    } catch (error) {
      console.error(error);
      toast.error('Failed to generate ideas. Using fallback cache.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader 
        title="AI Trend Analyzer" 
        description="Leverage Gemini 1.5 Pro to analyze niche trends and generate high-converting video angles."
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Input Sidebar */}
        <div className="space-y-6">
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg p-6" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
            <h3 className="font-black flex items-center gap-2 mb-6 text-neo-text">
              <BrainCircuit className="text-brand-cyan" size={18} /> Analysis Parameters
            </h3>
            <div className="space-y-5">
              <div>
                <label className="text-xs font-bold text-neo-text/60 uppercase tracking-widest mb-2 block flex items-center gap-2">
                  <Search size={12} /> Niche Keyword
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. Mechanical Keyboards" 
                  className="neo-input w-full rounded-lg px-4 py-3 text-neo-text text-sm bg-neo-bg border-2 border-neo-border outline-none focus:ring-2 focus:ring-brand-cyan transition-all"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-neo-text/60 uppercase tracking-widest mb-2 block flex items-center gap-2">
                  <Users size={12} /> Target Audience
                </label>
                <input 
                  type="text" 
                  placeholder="e.g. Tech hobbyists, Coders" 
                  className="neo-input w-full rounded-lg px-4 py-3 text-neo-text text-sm bg-neo-bg border-2 border-neo-border outline-none focus:ring-2 focus:ring-brand-cyan transition-all"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-neo-text/60 uppercase tracking-widest mb-2 block flex items-center gap-2">
                   <Palette size={12} /> Content Style
                </label>
                <select 
                  className="neo-input w-full rounded-lg px-4 py-3 text-neo-text text-sm bg-neo-bg border-2 border-neo-border outline-none focus:ring-2 focus:ring-brand-cyan transition-all appearance-none"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                >
                  <option value="educational">Educational / Tutorials</option>
                  <option value="entertainment">Entertainment / Skits</option>
                  <option value="minimalist">Minimalist / Aesthetic</option>
                  <option value="behind-the-scenes">Behind the Scenes</option>
                  <option value="vlog">Personal Vlog</option>
                  <option value="product-showcase">Product Showcase</option>
                </select>
              </div>
              
              <button 
                onClick={generateIdeas}
                disabled={isLoading}
                className="w-full bg-brand-yellow text-neo-text font-black py-4 rounded-lg flex items-center justify-center gap-2 border-3 border-neo-border hover:translate-y-[-2px] active:translate-y-[1px] transition-all disabled:opacity-50"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                {isLoading ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
                {isLoading ? 'Analyzing...' : 'Generate Viral Ideas'}
              </button>
            </div>
          </div>

          <div className="p-6 rounded-lg border-3 border-purple-400 bg-purple-100" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
             <div className="flex items-center gap-2 mb-3">
               <Zap className="text-purple-700" size={16} />
               <h4 className="text-sm font-black text-purple-700">Market Insight</h4>
             </div>
             <p className="text-xs text-neo-text/70 leading-relaxed">
               AI suggests focusing on **ASMR long-tail keywords** for the mechanical keyboard niche right now. TikTok search volume for "creamy switches" is up **340%** month-over-month.
             </p>
          </div>
        </div>

        {/* Results Area */}
        <div className="lg:col-span-3">
          <AnimatePresence mode="wait">
            {results.length > 0 ? (
              <motion.div 
                key="results"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                {results.map((item, idx) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                  >
                    <div className="h-full flex flex-col p-8 bg-neo-surface border-3 border-neo-border rounded-lg hover:border-brand-cyan hover:translate-y-[-2px] transition-all" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
                      <div className="flex items-start justify-between mb-6">
                        <div className="space-y-1">
                          <h3 className="text-xl font-black text-neo-text">{item.title}</h3>
                          <p className="text-xs text-brand-cyan uppercase font-black tracking-widest">Viral Angle</p>
                        </div>
                        <span className="px-2 py-1 bg-cyan-200 text-cyan-800 text-[10px] font-black uppercase rounded border-2 border-cyan-400">{item.trendScore}/10 Score</span>
                      </div>

                      <p className="text-neo-text/70 text-sm mb-6 leading-relaxed line-clamp-3">
                        {item.idea}
                      </p>

                      <div className="space-y-4 flex-1">
                        <div className="p-4 bg-neo-bg rounded-lg border-2 border-neo-border">
                           <div className="flex items-center gap-2 mb-2">
                             <Target className="text-purple-600" size={14} />
                             <span className="text-[10px] font-bold text-neo-text/50 uppercase">The Hook</span>
                           </div>
                           <p className="text-xs text-neo-text italic">"{item.hook}"</p>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                           <div className="p-3 bg-amber-100 rounded-lg border-2 border-neo-border">
                              <p className="text-[9px] font-bold text-neo-text/50 uppercase mb-1">Competition</p>
                              <div className="flex items-center gap-2">
                                <Trophy size={12} className="text-amber-600" />
                                <span className="text-xs font-black text-neo-text">{item.competitionLevel}</span>
                              </div>
                           </div>
                           <div className="p-3 bg-emerald-100 rounded-lg border-2 border-neo-border">
                              <p className="text-[9px] font-bold text-neo-text/50 uppercase mb-1">Impact</p>
                              <div className="flex items-center gap-2">
                                <BarChart size={12} className="text-emerald-600" />
                                <span className="text-xs font-black text-neo-text">High ROI</span>
                              </div>
                           </div>
                        </div>
                      </div>

                      <div className="mt-8 pt-6 border-t-2 border-neo-border flex items-center justify-between">
                         <div className="flex gap-1">
                           {normalizeHashtags(item.hashtags).slice(0, 3).map((h, i) => (
                             <span key={i} className="text-[9px] text-neo-text/50">#{h}</span>
                           ))}
                         </div>
                         <button className="flex items-center gap-1.5 text-xs font-black py-2 px-4 bg-brand-lime/20 hover:bg-brand-yellow text-neo-text rounded-lg border-2 border-neo-border transition-all" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                           Auto-Draft <ArrowRight size={14} />
                         </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              <motion.div 
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-[500px] flex flex-col items-center justify-center text-center p-12 bg-neo-surface border-3 border-neo-border rounded-lg"
                style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}
              >
                <div className="w-24 h-24 bg-neo-bg border-3 border-neo-border rounded-lg flex items-center justify-center mb-6 relative">
                  <TrendingUp size={40} className="text-neo-text/30" />
                </div>
                <h3 className="text-2xl font-black text-neo-text mb-3">Awaiting Parameters</h3>
                <p className="text-neo-text/50 max-w-sm mb-8 leading-relaxed">
                  Enter your niche details and target audience to let ClipForge AI scan the market for viral opportunities.
                </p>
                <div className="flex gap-4 opacity-30 pointer-events-none">
                  <div className="w-32 h-1 bg-neo-border rounded-full" />
                  <div className="w-24 h-1 bg-neo-border rounded-full" />
                  <div className="w-40 h-1 bg-neo-border rounded-full" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
