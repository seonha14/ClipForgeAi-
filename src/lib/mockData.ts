/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Content, ConnectedAccount, ContentAnalytics, TrendIdea, Platform } from '../types';

export const mockContents: Content[] = [
  {
    id: '1',
    title: 'Top 5 AI Tools for Creators in 2024',
    description: 'A quick rundown of the best AI tools that actually save time.',
    caption: 'Stop wasting time! 🚀 Use these AI tools instead.',
    hashtags: ['creators', 'aitools', 'productivity'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400&q=80',
    videoUrl: '',
    platforms: ['youtube', 'tiktok'],
    scheduleDate: '2024-05-20',
    scheduleTime: '10:00',
    visibility: 'public',
    status: 'posted',
    createdAt: '2024-05-15T10:00:00Z',
  },
  {
    id: '2',
    title: 'How I Gained 10k Followers in 30 Days',
    description: 'The strategy I used to explode my growth.',
    caption: 'Consistency is key, but strategy is king. 👑',
    hashtags: ['growth', 'marketing', 'socialmedia'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=400&q=80',
    videoUrl: '',
    platforms: ['instagram', 'tiktok'],
    scheduleDate: '2024-05-22',
    scheduleTime: '14:30',
    visibility: 'public',
    status: 'scheduled',
    createdAt: '2024-05-16T11:00:00Z',
  },
  {
    id: '3',
    title: 'Minimalist Desk Setup Tour',
    description: 'Designing a space for maximum focus.',
    caption: 'Less is more. 🖥️✨',
    hashtags: ['workspace', 'minimalism', 'setup'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?w=400&q=80',
    videoUrl: '',
    platforms: ['youtube', 'instagram'],
    scheduleDate: '2024-05-25',
    scheduleTime: '09:00',
    visibility: 'public',
    status: 'draft',
    createdAt: '2024-05-17T08:00:00Z',
  }
];

export const mockAccounts: ConnectedAccount[] = [
  {
    id: 'a1',
    platform: 'youtube',
    accountName: 'TechForge Gaming',
    status: 'connected',
    createdAt: '2024-01-10T12:00:00Z',
  },
  {
    id: 'a2',
    platform: 'tiktok',
    accountName: '@clipforge_ai',
    status: 'connected',
    createdAt: '2024-02-15T09:00:00Z',
  },
  {
    id: 'a3',
    platform: 'instagram',
    accountName: 'clipforge.official',
    status: 'expired',
    createdAt: '2024-03-20T14:00:00Z',
  }
];

export const mockAnalytics: ContentAnalytics[] = [
  {
    id: 'an1',
    contentId: '1',
    accountId: 'acc1',
    externalContentId: 'yt1',
    title: 'How to use AI',
    thumbnailUrl: 'https://images.unsplash.com/photo-1677442136019-21780ecad995',
    platform: 'youtube',
    views: 45200,
    likes: 3200,
    comments: 450,
    shares: 120,
    watchTime: 450,
    engagementRate: 8.5,
    postedAt: '2024-05-15T12:00:00Z',
    dataStatus: 'real',
    performanceStatus: 'high'
  },
  {
    id: 'an2',
    contentId: '1',
    accountId: 'acc1',
    externalContentId: 'tt1',
    title: 'AI is taking over',
    thumbnailUrl: 'https://images.unsplash.com/photo-1677442136019-21780ecad995',
    platform: 'tiktok',
    views: 89000,
    likes: 12400,
    comments: 890,
    shares: 2100,
    watchTime: 120,
    engagementRate: 15.2,
    postedAt: '2024-05-15T12:10:00Z',
    dataStatus: 'real',
    performanceStatus: 'high'
  }
];

export const mockTrends: TrendIdea[] = [
  {
    id: 'ti1',
    keyword: 'AI Productivity',
    targetAudience: 'Content Creators',
    contentStyle: 'Short-form tips',
    platformTarget: 'tiktok',
    idea: 'Show how to use 3 specific AI tools to automate your workflow in under 60 seconds.',
    title: 'Automate Your Edits with AI',
    description: 'Stop spending hours on captions. Here is how I do it in seconds.',
    hashtags: ['automation', 'editing', 'tips'],
    hook: 'I found a way to edit my videos 10x faster and it only takes one click.',
    angle: 'Efficiency and speed for busy creators.',
    cta: 'Check out the tools in my bio!',
    trendScore: 'High',
    competitionLevel: 'Medium',
    recommendedTime: '18:00',
    createdAt: '2024-05-18T10:00:00Z',
  }
];
