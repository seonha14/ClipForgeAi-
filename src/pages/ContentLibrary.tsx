/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  Search, 
  Filter, 
  Grid, 
  List as ListIcon, 
  MoreVertical, 
  Play, 
  Edit3, 
  Trash2, 
  Copy, 
  BarChart3,
  Download,
  FilterX,
  RefreshCw,
  Archive
} from 'lucide-react';
import { SectionHeader, GlassCard, Badge } from '../components/ui/Cards';
import { useStore } from '../store/useStore';
import { formatDate, cn } from '../lib/utils';
import { ConfirmModal } from '../components/ui/Modal';
import toast from 'react-hot-toast';

export default function ContentLibrary() {
  const { contents, deleteContent, archiveContent, retryUpload } = useStore();
  const [search, setSearch] = useState('');
  const [filterPlatform, setFilterPlatform] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [itemToArchive, setItemToArchive] = useState<string | null>(null);

  const filteredContents = contents.filter(item => {
    if (item.status === 'archived') return false;
    const matchesSearch = item.title.toLowerCase().includes(search.toLowerCase());
    const matchesPlatform = filterPlatform === 'all' || item.platforms.includes(filterPlatform as any);
    return matchesSearch && matchesPlatform;
  });

  return (
    <div className="space-y-8">
      <SectionHeader 
        title="Content Library" 
        description="Search, manage, and repurpose your entire history of created short-form content."
      />

      {/* Filters Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="relative w-full md:w-96 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neo-text/40 group-focus-within:text-brand-cyan transition-colors" size={18} />
          <input 
            type="text" 
            placeholder="Search by title..." 
            className="neo-input w-full bg-neo-bg border-2 border-neo-border rounded-lg pl-12 pr-4 py-4 text-neo-text outline-none focus:ring-2 focus:ring-brand-cyan transition-all font-medium"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-4 w-full md:w-auto">
          <div className="flex items-center gap-2 px-4 py-3 bg-neo-bg border-2 border-neo-border rounded-lg shrink-0">
             <Filter size={16} className="text-neo-text/50" />
             <select 
               className="bg-transparent border-none text-sm font-bold text-neo-text outline-none cursor-pointer"
               value={filterPlatform}
               onChange={(e) => setFilterPlatform(e.target.value)}
             >
               <option value="all">All Channels</option>
               <option value="youtube">YouTube</option>
               <option value="tiktok">TikTok</option>
               <option value="instagram">Instagram</option>
             </select>
          </div>

          <div className="flex items-center gap-1.5 p-1.5 bg-neo-bg rounded-lg border-2 border-neo-border" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
            <button 
              onClick={() => setViewMode('grid')}
              className={cn("p-2 rounded-lg transition-all", viewMode === 'grid' ? "bg-brand-yellow text-neo-text border-2 border-neo-border" : "text-neo-text/50 hover:text-neo-text")}
              style={viewMode === 'grid' ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
            >
              <Grid size={18} />
            </button>
            <button 
              onClick={() => setViewMode('list')}
              className={cn("p-2 rounded-lg transition-all", viewMode === 'list' ? "bg-brand-yellow text-neo-text border-2 border-neo-border" : "text-neo-text/50 hover:text-neo-text")}
              style={viewMode === 'list' ? { boxShadow: '2px 2px 0px 0px #1a1a1a' } : {}}
            >
              <ListIcon size={18} />
            </button>
          </div>
        </div>
      </div>

      {filteredContents.length > 0 ? (
        viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredContents.map((item) => (
              <div key={item.id} className="bg-neo-surface border-3 border-neo-border rounded-lg p-0 flex flex-col group h-full" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
                <div className="relative aspect-[9/16] bg-neo-bg overflow-hidden rounded-t-[inherit]">
                   <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                   <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                   
                   <div className="absolute top-4 left-4 flex gap-2">
                     <Badge variant={item.status === 'posted' ? 'success' : item.status === 'failed' ? 'error' : 'info'}>
                       {item.status}
                     </Badge>
                     {item.status === 'failed' && (
                       <button 
                         onClick={() => retryUpload(item.id)}
                         className="p-1 px-1.5 bg-brand-yellow text-neo-text rounded border-2 border-neo-border font-bold text-[8px] hover:bg-brand-lime transition-colors"
                       >
                         RETRY
                       </button>
                     )}
                   </div>

                   <div className="absolute bottom-4 left-4 right-4 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                      <div className="flex gap-2">
                        <button className="flex-1 py-2.5 bg-neo-surface text-neo-text rounded-lg font-black flex items-center justify-center gap-2 border-2 border-neo-border hover:bg-brand-lime/20 text-xs" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                          <Play size={14} fill="currentColor" /> Preview
                        </button>
                        <button className="p-2.5 bg-cyan-200 rounded-lg text-cyan-800 border-2 border-neo-border hover:bg-cyan-300 transition-colors" style={{ boxShadow: '2px 2px 0px 0px #1a1a1a' }}>
                          <Download size={14} />
                        </button>
                      </div>
                   </div>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                   <h3 className="font-black text-neo-text mb-2 line-clamp-1">{item.title}</h3>
                   <div className="flex items-center justify-between mt-auto">
                      <div className="flex gap-1.5">
                         {item.platforms.map(p => (
                            <span key={p} className="p-1 px-1.5 flex items-center gap-1 text-[9px] uppercase font-bold tracking-tight bg-neo-bg border border-neo-border rounded">
                               {p === 'youtube' && <span className="w-1.5 h-1.5 bg-rose-500 rounded-full" />}
                               {p === 'tiktok' && <span className="w-1.5 h-1.5 bg-cyan-500 rounded-full" />}
                               {p === 'instagram' && <span className="w-1.5 h-1.5 bg-purple-500 rounded-full" />}
                               {p}
                            </span>
                         ))}
                      </div>
                      <div className="flex items-center gap-1">
                        {item.status === 'posted' ? (
                          <button 
                             onClick={() => setItemToArchive(item.id)}
                             className="p-1.5 hover:bg-amber-200 rounded-lg text-neo-text/40 hover:text-amber-700 transition-colors"
                             title="Archive locally"
                          >
                             <Archive size={14} />
                          </button>
                        ) : (
                          <button 
                             onClick={() => setItemToDelete(item.id)}
                             className="p-1.5 hover:bg-rose-200 rounded-lg text-neo-text/40 hover:text-rose-600 transition-colors"
                             title="Delete draft"
                          >
                             <Trash2 size={14} />
                          </button>
                        )}
                        <button className="p-1.5 hover:bg-brand-lime/20 rounded-lg text-neo-text/40 hover:text-neo-text transition-colors">
                           <MoreVertical size={14} />
                        </button>
                      </div>
                   </div>
                   <p className="text-[10px] text-neo-text/50 uppercase tracking-widest mt-4 font-bold">Created {formatDate(item.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-neo-surface border-3 border-neo-border rounded-lg overflow-hidden divide-y-2 divide-neo-border" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
             {filteredContents.map((item) => (
                <div key={item.id} className="p-4 flex items-center gap-6 hover:bg-brand-lime/10 transition-colors group">
                   <div className="w-12 h-12 rounded-lg overflow-hidden bg-neo-bg shrink-0 border-2 border-neo-border">
                      <img src={item.thumbnailUrl} alt={item.title} className="w-full h-full object-cover" />
                   </div>
                   <div className="flex-1 min-w-0">
                      <h4 className="font-black text-neo-text truncate mb-0.5">{item.title}</h4>
                      <div className="flex items-center gap-3">
                         <span className="text-[10px] text-neo-text/50 uppercase tracking-widest font-black leading-none">{formatDate(item.createdAt)}</span>
                         <div className="flex gap-1">
                           {item.platforms.map(p => (
                              <span key={p} className="text-[10px] text-neo-text/60">#{p}</span>
                           ))}
                         </div>
                      </div>
                   </div>
                   <div className="hidden lg:flex items-center gap-8 text-right px-8">
                       <div>
                          <p className="text-xs font-black text-neo-text">12.5K</p>
                          <p className="text-[9px] text-neo-text/50 uppercase font-black">Views</p>
                       </div>
                       <div>
                          <p className="text-xs font-black text-neo-text">8.4%</p>
                          <p className="text-[9px] text-neo-text/50 uppercase font-black">Eng.</p>
                       </div>
                   </div>
                   <div className="flex items-center gap-2">
                      {item.status === 'failed' && (
                        <button 
                          onClick={() => retryUpload(item.id)}
                          className="p-2 hover:bg-cyan-200 rounded-lg text-cyan-600 transition-all"
                          title="Retry Upload"
                        >
                          <RefreshCw size={18} />
                        </button>
                      )}
                      <button className="p-2 hover:bg-brand-lime/20 rounded-lg text-neo-text/50 hover:text-neo-text transition-all"><Edit3 size={18} /></button>
                      {item.status === 'posted' ? (
                        <button 
                           onClick={() => setItemToArchive(item.id)}
                           className="p-2 hover:bg-amber-200 rounded-lg text-neo-text/40 hover:text-amber-700 transition-all"
                           title="Archive locally"
                        >
                           <Archive size={18} />
                        </button>
                      ) : (
                        <button 
                           onClick={() => setItemToDelete(item.id)}
                           className="p-2 hover:bg-rose-200 rounded-lg text-neo-text/40 hover:text-rose-600 transition-all"
                           title="Delete internally"
                        >
                           <Trash2 size={18} />
                        </button>
                      )}
                   </div>
                </div>
             ))}
          </div>
        )
      ) : (
        <div className="h-[400px] flex flex-col items-center justify-center bg-neo-surface border-3 border-neo-border rounded-lg p-12 text-center" style={{ boxShadow: '3px 3px 0px 0px #1a1a1a' }}>
           <div className="p-6 bg-neo-bg border-3 border-neo-border rounded-lg mb-6">
              <FilterX size={48} className="text-neo-text/30" />
           </div>
           <h3 className="text-xl font-black text-neo-text mb-2">No matching content found</h3>
           <p className="text-neo-text/50 mb-8 max-w-sm">Try adjusting your filters or search terms to find what you're looking for.</p>
           <button onClick={() => { setSearch(''); setFilterPlatform('all'); }} className="px-6 py-2.5 bg-neo-bg hover:bg-brand-lime/20 text-neo-text font-bold rounded-lg border-2 border-neo-border transition-all">Clear Filters</button>
        </div>
      )}

      <ConfirmModal 
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={async () => {
          if (itemToDelete) {
            await deleteContent(itemToDelete);
            setItemToDelete(null);
          }
        }}
        title="Remove Local Draft?"
        message="This will remove the local record from ClipForge. This action is safe: it will NOT delete anything from your social media accounts."
        variant="danger"
        confirmText="Yes, remove draft"
      />

      <ConfirmModal 
        isOpen={!!itemToArchive}
        onClose={() => setItemToArchive(null)}
        onConfirm={async () => {
          if (itemToArchive) {
            await archiveContent(itemToArchive);
            setItemToArchive(null);
          }
        }}
        title="Archive Published Content?"
        message="This will hide the record from your main library. This action ONLY affects ClipForge's local database. Your content on platforms like YouTube will NOT be touched."
        variant="brand"
        confirmText="Yes, archive record"
      />
    </div>
  );
}
