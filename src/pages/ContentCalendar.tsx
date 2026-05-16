/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  List, 
  LayoutGrid,
  Filter,
  RefreshCw,
  Plus,
  MoreVertical,
  Clock,
  Youtube,
  Music,
  Instagram,
  Edit2,
  Trash2,
  Copy
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { cn, formatDate } from '../lib/utils';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addDays,
  isToday
} from 'date-fns';
import { ConfirmModal } from '../components/ui/Modal';
import toast from 'react-hot-toast';

export default function ContentCalendar() {
  const { contents, deleteContent } = useStore();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const filteredContents = contents.filter(item => {
    const matchesPlatform = selectedPlatform === 'all' || item.platforms.includes(selectedPlatform as any);
    return matchesPlatform;
  });

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'youtube': return <Youtube size={14} className="text-rose-500" />;
      case 'tiktok': return <Music size={14} className="text-cyan-400" />;
      case 'instagram': return <Instagram size={14} className="text-purple-400" />;
      default: return null;
    }
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'posted': return 'success';
      case 'scheduled': return 'info';
      case 'draft': return 'default';
      case 'failed': return 'error';
      default: return 'default';
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <SectionHeader 
          title="Content Calendar" 
          description="View and manage your publishing window across all platforms."
        />
        <div className="flex items-center gap-3 bg-white/5 p-1.5 rounded-2xl border border-white/10 shrink-0">
          <button 
            onClick={() => setViewMode('calendar')}
            className={cn("p-2 rounded-xl transition-all", viewMode === 'calendar' ? "bg-brand-cyan text-slate-950 shadow-lg shadow-brand-cyan/20" : "text-slate-400 hover:text-white")}
          >
            <LayoutGrid size={20} />
          </button>
          <button 
             onClick={() => setViewMode('list')}
             className={cn("p-2 rounded-xl transition-all", viewMode === 'list' ? "bg-brand-cyan text-slate-950 shadow-lg shadow-brand-cyan/20" : "text-slate-400 hover:text-white")}
          >
            <List size={20} />
          </button>
        </div>
      </div>

      <GlassCard className="p-0 overflow-hidden border-white/5">
        {/* Toolbar */}
        <div className="p-6 border-b border-white/10 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <h3 className="text-xl font-bold font-display text-white">
              {format(currentDate, 'MMMM yyyy')}
            </h3>
            <div className="flex items-center gap-1 ml-4 bg-white/5 p-1 rounded-xl">
               <button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400"><ChevronLeft size={18} /></button>
               <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 text-xs font-bold text-slate-300 hover:text-white transition-colors">Today</button>
               <button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400"><ChevronRight size={18} /></button>
            </div>
          </div>

          <div className="flex items-center gap-4 ml-auto">
            <button 
                onClick={() => useStore.getState().runScheduler()}
                className="bg-white/5 hover:bg-white/10 text-slate-300 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 border border-white/5 transition-all"
            >
              <RefreshCw size={16} /> Run Scheduler Now
            </button>
            <div className="flex items-center gap-2">
              <Filter size={16} className="text-slate-500" />
              <select 
                className="bg-transparent border-none text-sm font-bold text-slate-300 outline-none cursor-pointer"
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
              >
                <option value="all">All Platforms</option>
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
                <option value="instagram">Instagram</option>
              </select>
            </div>
            <button className="bg-brand-cyan text-slate-950 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 hover:scale-[1.02] transition-all">
              <Plus size={16} /> New Post
            </button>
          </div>
        </div>

        {viewMode === 'calendar' ? (
          <div className="grid grid-cols-7 border-b border-white/10">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <div key={day} className="py-3 text-center text-[10px] font-black uppercase tracking-widest text-slate-500 border-r border-white/5 last:border-0 border-b border-white/10 bg-white/[0.02]">
                {day}
              </div>
            ))}
            {calendarDays.map((day, idx) => {
              const dayContent = filteredContents.filter(c => c.scheduleDate === format(day, 'yyyy-MM-dd'));
              return (
                <div 
                  key={day.toString()} 
                  className={cn(
                    "min-h-[140px] p-2 border-r border-b border-white/5 group hover:bg-white/[0.01] transition-colors relative",
                    !isSameMonth(day, monthStart) && "opacity-20 pointer-events-none",
                    idx % 7 === 6 && "border-r-0"
                  )}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className={cn(
                      "text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full transition-colors",
                      isToday(day) ? "bg-brand-cyan text-slate-950" : "text-slate-500 group-hover:text-slate-300"
                    )}>
                      {format(day, 'd')}
                    </span>
                  </div>
                  <div className="space-y-1.5 overflow-y-auto max-h-[100px] scrollbar-hide">
                    {dayContent.map(content => (
                      <div 
                        key={content.id} 
                        className="p-1 px-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-md text-[10px] truncate flex items-center gap-1.5 cursor-pointer transition-colors"
                        title={`${content.title} (${content.status})`}
                      >
                         {getPlatformIcon(content.platforms[0])}
                         <span className="font-semibold text-slate-300 truncate">{content.title}</span>
                      </div>
                    ))}
                  </div>
                  <button className="absolute bottom-2 right-2 p-1 bg-white/5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-brand-cyan/20 hover:text-brand-cyan">
                    <Plus size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-white/5 p-2">
            {filteredContents.length > 0 ? filteredContents.map((item) => (
              <div key={item.id} className="p-4 hover:bg-white/[0.02] transition-colors flex items-center gap-6 rounded-2xl group">
                <div className="w-16 h-20 rounded-xl overflow-hidden bg-slate-800 shrink-0 border border-white/5">
                   <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-lg font-bold text-white truncate mb-1">{item.title}</h4>
                   <div className="flex items-center gap-4">
                     <div className="flex items-center gap-1 text-xs text-slate-500">
                       <Clock size={14} /> {item.scheduleTime}
                     </div>
                     <div className="flex items-center gap-1.5">
                       {item.platforms.map(p => (
                         <div key={p} className="p-1 bg-white/5 rounded-md">{getPlatformIcon(p)}</div>
                       ))}
                     </div>
                     <Badge variant={getStatusVariant(item.status)}>{item.status}</Badge>
                   </div>
                </div>
                <div className="text-right hidden md:block">
                  <p className="text-sm font-bold text-white mb-1">{formatDate(item.scheduleDate)}</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Scheduled Posting</p>
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button className="p-2 hover:bg-white/10 rounded-xl text-slate-400 hover:text-brand-cyan transition-colors" title="Edit"><Edit2 size={18} /></button>
                  <button className="p-2 hover:bg-white/10 rounded-xl text-slate-400 hover:text-brand-cyan transition-colors" title="Duplicate"><Copy size={18} /></button>
                  <button 
                    onClick={() => setItemToDelete(item.id)}
                    className="p-2 hover:bg-rose-500/10 rounded-xl text-slate-600 hover:text-rose-500 transition-colors" 
                    title="Delete"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            )) : (
              <div className="p-20 flex flex-col items-center justify-center text-center">
                 <div className="p-6 bg-white/5 rounded-full mb-6">
                   <CalendarIcon size={40} className="text-slate-700" />
                 </div>
                 <h3 className="text-xl font-bold text-white mb-2">No content scheduled</h3>
                 <p className="text-slate-500">All quiet on the distribution front.</p>
              </div>
            )}
          </div>
        )}
      </GlassCard>

      <ConfirmModal 
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={async () => {
          if (itemToDelete) {
            await deleteContent(itemToDelete);
            toast.success('Scheduled post deleted');
            setItemToDelete(null);
          }
        }}
        title="Delete Scheduled Post"
        message="Are you sure you want to delete this scheduled post? This action cannot be undone."
        variant="danger"
        confirmText="Delete Post"
      />
    </div>
  );
}
