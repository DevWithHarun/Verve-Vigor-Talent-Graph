'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  limit,
  orderBy,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  Bell,
  CalendarDays,
  Camera,
  CheckCircle2,
  Heart,
  Image as ImageIcon,
  Menu,
  MessageCircle,
  MessageSquare,
  Plus,
  Search,
  Send,
  Share2,
  Trophy,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  useCollection,
  useDoc,
  useFirebaseApp,
  useFirestore,
  useMemoFirebase,
  useUser,
} from '@/integrations/firebase';
import { uploadFileWithProgress } from '@/integrations/firebase/storage';
import { useMessagingUnread } from '@/features/messaging';
import { AthleteClubInvitations, SquadChatWidget } from '@/features/club';
import { AthleteTrainingSessions, MatchActionCenter } from '@/features/athlete';
import type {
  AthleteProfile,
  ClubMatch,
  ClubMember,
  ClubProfile,
  PracticeSession,
  ProfileView,
  UserAccount,
} from '@/shared/types';
import '@/features/feed/styles/feed.css';

const MAX_FEED_MEDIA_SIZE = 50 * 1024 * 1024;

const FEED_CATEGORIES = ['all', 'football', 'scouting', 'training', 'basketball'] as const;
type FeedCategory = (typeof FEED_CATEGORIES)[number];
type ActiveTab = 'feed' | 'analytics' | 'alerts' | 'team';
type PostStyle = 'gold' | 'neon' | 'fire' | 'scout';
type MediaType = 'photo' | 'video';

interface StoryItem {
  id: string;
  authorId?: string;
  name: string;
  avatar: string;
  image: string;
  videoUrl?: string;
  caption: string;
}

interface FirestorePost {
  id: string;
  authorId: string;
  authorName: string;
  authorRole?: string;
  authorAvatar?: string;
  authorEmail?: string;
  verified?: boolean;
  category?: string;
  styleType?: PostStyle;
  badgeText?: string;
  platform?: string;
  content: string;
  videoUrl?: string;
  videoThumb?: string;
  videoTitle?: string;
  imageUrl?: string;
  mediaUrl?: string;
  mediaType?: 'photo' | 'video' | 'image';
  effect?: 'spotlight' | 'warm' | 'bw' | 'none';
  likes?: string[];
  likesCount?: number;
  commentsCount?: number;
  createdAt: string;
  recentComments?: Array<{
    id: string;
    author: string;
    authorColor?: string;
    time: string;
    text: string;
  }>;
}

interface FirestoreNotification {
  id: string;
  type?: string;
  title?: string;
  message?: string;
  text?: string;
  body?: string;
  actorName?: string;
  isRead?: boolean;
  createdAt?: string;
}

const stripEmoji = (value?: string) =>
  (value || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

const titleCase = (value?: string) => {
  const clean = stripEmoji(value);
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : '';
};

const getInitials = (name?: string, fallback = 'TG') => {
  const initials = (name || '')
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return initials || fallback;
};

const DASHBOARD_BY_ROLE: Record<string, string> = {
  athlete: '/',
  club: '/club-dashboard',
  coach: '/coach-dashboard',
  scout: '/scout-dashboard',
  analyst: '/analyst-dashboard',
  admin: '/',
};

export default function FeedPage() {
  const [, setLocation] = useLocation();
  const firestore = useFirestore();
  const firebaseApp = useFirebaseApp();
  const { user } = useUser();
  const unreadMessagesCount = useMessagingUnread();

  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FeedCategory>('all');

  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoData, setVideoData] = useState<{ title: string; src?: string; thumb?: string }>({ title: '' });
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [storyData, setStoryData] = useState<{ name: string; image: string; videoUrl?: string; caption: string }>({
    name: '',
    image: '',
    caption: '',
  });
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');

  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState<Exclude<FeedCategory, 'all'>>('football');
  const [currentStyle] = useState<PostStyle>('gold');
  const [currentEffect, setCurrentEffect] = useState<'none' | 'spotlight' | 'warm' | 'bw'>('none');
  const [attachedMediaType, setAttachedMediaType] = useState<MediaType | null>(null);
  const [attachedMediaFile, setAttachedMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [mediaUploadProgress, setMediaUploadProgress] = useState<number | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const postsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'feed_posts'), orderBy('createdAt', 'desc'), limit(50));
  }, [firestore]);
  const { data: realPosts, isLoading: isPostsLoading } = useCollection<FirestorePost>(postsQuery);

  const notifsQuery = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return query(collection(firestore, 'notifications', user.uid, 'items'), orderBy('createdAt', 'desc'), limit(30));
  }, [firestore, user?.uid]);
  const { data: realNotifications, isLoading: isNotifsLoading } = useCollection<FirestoreNotification>(notifsQuery);
  const unreadAlertsCount = realNotifications?.filter((notification) => !notification.isRead).length || 0;

  const storiesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'feed_stories'), orderBy('createdAt', 'desc'), limit(15));
  }, [firestore]);
  const { data: realStories } = useCollection<StoryItem>(storiesQuery);

  const athletesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'athletes'), limit(25));
  }, [firestore]);
  const { data: dbAthletes } = useCollection<AthleteProfile>(athletesQuery);

  const currentAthleteDocRef = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return doc(firestore, 'athletes', user.uid);
  }, [firestore, user?.uid]);
  const { data: currentAthleteProfile } = useDoc<AthleteProfile>(currentAthleteDocRef);

  const userAccountDocRef = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user?.uid]);
  const { data: userAccount } = useDoc<UserAccount>(userAccountDocRef);

  const clubMembershipsQuery = useMemoFirebase(() => (
    firestore && user?.uid
      ? query(collection(firestore, 'club_members'), where('userId', '==', user.uid), where('status', '==', 'active'))
      : null
  ), [firestore, user?.uid]);
  const { data: clubMemberships } = useCollection<ClubMember>(clubMembershipsQuery);
  const activeClubId = clubMemberships?.[0]?.clubId
    || (currentAthleteProfile?.clubStatus === 'active' ? currentAthleteProfile.affiliatedClubId : undefined);

  const clubDocRef = useMemoFirebase(() => (
    firestore && activeClubId ? doc(firestore, 'clubs', activeClubId) : null
  ), [firestore, activeClubId]);
  const { data: activeClub } = useDoc<ClubProfile>(clubDocRef);

  const clubMatchesQuery = useMemoFirebase(() => (
    firestore && activeClubId
      ? query(collection(firestore, 'matches'), where('clubId', '==', activeClubId), limit(30))
      : null
  ), [firestore, activeClubId]);
  const { data: clubMatches } = useCollection<ClubMatch>(clubMatchesQuery);

  const clubPracticesQuery = useMemoFirebase(() => (
    firestore && activeClubId
      ? query(collection(firestore, 'practices'), where('clubId', '==', activeClubId), limit(30))
      : null
  ), [firestore, activeClubId]);
  const { data: clubPractices } = useCollection<PracticeSession>(clubPracticesQuery);

  const profileViewsQuery = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return query(collection(firestore, 'profile_views', user.uid, 'viewers'), orderBy('viewedAt', 'desc'));
  }, [firestore, user?.uid]);
  const { data: profileViews } = useCollection<ProfileView>(profileViewsQuery);

  useEffect(() => {
    return () => {
      if (mediaPreview?.startsWith('blob:')) URL.revokeObjectURL(mediaPreview);
    };
  }, [mediaPreview]);

  useEffect(() => {
    try {
      setIsDarkTheme(window.localStorage.getItem('tg-feed-theme') === 'dark');
    } catch (error) {
      console.warn('Could not load feed theme preference.', error);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('tg-feed-theme', isDarkTheme ? 'dark' : 'light');
    } catch (error) {
      console.warn('Could not save feed theme preference.', error);
    }
  }, [isDarkTheme]);

  const currentUserRole = userAccount?.role || 'athlete';
  const dashboardPath = DASHBOARD_BY_ROLE[currentUserRole] || '/';
  const avatarUrl = currentAthleteProfile?.photoUrl || user?.photoURL || '';
  const avatarName = currentAthleteProfile
    ? `${currentAthleteProfile.firstName || ''} ${currentAthleteProfile.lastName || ''}`.trim()
    : user?.displayName || userAccount?.firstName || 'Talent Graph member';

  const showToast = (message: string) => {
    setToastMsg(message);
    window.setTimeout(() => {
      setToastMsg((current) => current === message ? null : current);
    }, 2800);
  };

  const requireAuth = (callback: () => void) => {
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }
    callback();
  };

  const handleProfileClick = () => {
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }
    setLocation(dashboardPath);
  };

  const handleOpenCreateSheet = (type?: MediaType) => {
    requireAuth(() => {
      setCreateSheetOpen(true);
      if (type) {
        window.setTimeout(() => triggerFileInput(type), 0);
      }
    });
  };

  const triggerFileInput = (type: MediaType) => {
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = type === 'video' ? 'video/*' : 'image/*';
    fileInputRef.current.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      showToast('Choose an image or video file.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_FEED_MEDIA_SIZE) {
      showToast('Media files must be 50 MB or smaller.');
      event.target.value = '';
      return;
    }

    setAttachedMediaType(isVideo ? 'video' : 'photo');
    setAttachedMediaFile(file);
    setMediaPreview(URL.createObjectURL(file));
    setMediaUploadProgress(null);
    showToast(isVideo ? 'Video attached.' : 'Photo attached.');
    event.target.value = '';
  };

  const removeAttachedMedia = () => {
    if (mediaPreview?.startsWith('blob:')) URL.revokeObjectURL(mediaPreview);
    setMediaPreview(null);
    setAttachedMediaFile(null);
    setAttachedMediaType(null);
    setMediaUploadProgress(null);
  };

  const displayStories: StoryItem[] = useMemo(() => {
    if (realStories?.length) {
      return realStories.map((story) => {
        const athlete = dbAthletes?.find((profile) => profile.uid === story.authorId);
        return athlete
          ? {
              ...story,
              name: [athlete.firstName, athlete.lastName].filter(Boolean).join(' ') || athlete.nickname || athlete.username || story.name,
              avatar: athlete.photoUrl || story.avatar,
            }
          : story;
      });
    }

    const latestPost = realPosts?.[0];
    if (!latestPost) return [];
    const image = latestPost.mediaType === 'video'
      ? latestPost.videoThumb || ''
      : latestPost.imageUrl || latestPost.mediaUrl || latestPost.videoThumb || '';
    return [{
      id: latestPost.id,
      name: latestPost.authorName || 'Athlete',
      avatar: latestPost.authorAvatar || image,
      image,
      videoUrl: latestPost.mediaType === 'video' ? latestPost.videoUrl || latestPost.mediaUrl : undefined,
      caption: latestPost.content || latestPost.videoTitle || 'Latest post',
    }];
  }, [realStories, realPosts, dbAthletes]);

  const filteredPosts = useMemo(() => {
    if (!realPosts) return [];
    const term = searchQuery.toLowerCase().trim();
    return realPosts.filter((post) => {
      const category = (post.category || '').toLowerCase();
      const matchesCategory = selectedCategory === 'all' || category === selectedCategory;
      const matchesSearch = !term
        || post.content?.toLowerCase().includes(term)
        || post.authorName?.toLowerCase().includes(term)
        || category.includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [realPosts, selectedCategory, searchQuery]);

  const myPosts = useMemo(() => {
    if (!user || !realPosts) return [];
    return realPosts.filter((post) => post.authorId === user.uid);
  }, [user, realPosts]);

  const myTotalLikes = useMemo(
    () => myPosts.reduce((total, post) => total + (post.likesCount || post.likes?.length || 0), 0),
    [myPosts],
  );
  const myTotalComments = useMemo(
    () => myPosts.reduce((total, post) => total + (post.commentsCount || post.recentComments?.length || 0), 0),
    [myPosts],
  );

  const upcomingClubMatches = useMemo(() => (
    (clubMatches || [])
      .filter((match) => !match.result && new Date(`${match.date}T00:00:00`).getTime() >= Date.now() - 86_400_000)
      .sort((first, second) => first.date.localeCompare(second.date))
      .slice(0, 3)
  ), [clubMatches]);

  const recentClubResults = useMemo(() => (
    (clubMatches || [])
      .filter((match) => !!match.result)
      .sort((first, second) => second.date.localeCompare(first.date))
      .slice(0, 3)
  ), [clubMatches]);

  const upcomingPractices = useMemo(() => (
    (clubPractices || [])
      .filter((practice) => new Date(`${practice.date}T00:00:00`).getTime() >= Date.now() - 86_400_000)
      .sort((first, second) => `${first.date} ${first.time}`.localeCompare(`${second.date} ${second.time}`))
      .slice(0, 3)
  ), [clubPractices]);

  const handleLikeToggle = async (postId: string) => {
    if (!firestore) return;
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }

    const targetPost = realPosts?.find((post) => post.id === postId);
    if (!targetPost) return;

    const currentLikes = targetPost.likes || [];
    const hasLiked = currentLikes.includes(user.uid);
    const nextCount = hasLiked
      ? Math.max(0, (targetPost.likesCount || currentLikes.length || 1) - 1)
      : (targetPost.likesCount || currentLikes.length || 0) + 1;

    try {
      await updateDoc(doc(firestore, 'feed_posts', postId), {
        likes: hasLiked ? arrayRemove(user.uid) : arrayUnion(user.uid),
        likesCount: nextCount,
      });
    } catch (error) {
      console.error('Error updating like:', error);
      showToast('Could not update like.');
    }
  };

  const handleCommentSubmit = async () => {
    const text = stripEmoji(commentInput);
    if (!text || !commentPostId) return;
    if (!firestore) return;
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }

    const authorName = user.displayName || user.email?.split('@')[0] || 'Athlete';
    const newComment = {
      id: `comment-${Date.now()}`,
      author: authorName,
      time: 'Just now',
      text,
    };

    try {
      const postRef = doc(firestore, 'feed_posts', commentPostId);
      const targetPost = realPosts?.find((post) => post.id === commentPostId);
      const existingComments = targetPost?.recentComments || [];

      await updateDoc(postRef, {
        commentsCount: (targetPost?.commentsCount || 0) + 1,
        recentComments: [newComment, ...existingComments.slice(0, 8)],
      });
      await addDoc(collection(firestore, 'feed_posts', commentPostId, 'comments'), {
        authorId: user.uid,
        authorName,
        authorAvatar: user.photoURL || '',
        text,
        createdAt: new Date().toISOString(),
      });

      setCommentInput('');
      setCommentPostId(null);
      showToast('Comment posted.');
    } catch (error) {
      console.error('Error posting comment:', error);
      showToast('Could not post comment.');
    }
  };

  const handleShare = async () => {
    try {
      if (navigator?.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
      }
      showToast('Post link copied.');
    } catch {
      showToast('Could not copy the post link.');
    }
  };

  const handlePublishPost = async () => {
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }

    const content = stripEmoji(postContent);
    if (!content && !attachedMediaFile) {
      showToast('Enter post text or attach media.');
      return;
    }
    if (!firestore) {
      showToast('Database not connected.');
      return;
    }

    setIsPublishing(true);
    try {
      const profileName = [currentAthleteProfile?.firstName, currentAthleteProfile?.lastName].filter(Boolean).join(' ');
      const accountName = [userAccount?.firstName, userAccount?.lastName].filter(Boolean).join(' ');
      const authorName = profileName || currentAthleteProfile?.nickname || accountName || user.displayName || user.email?.split('@')[0] || 'Verified Athlete';
      const authorAvatar = currentAthleteProfile?.photoUrl || user.photoURL || '';

      let mediaUrl: string | null = null;
      if (attachedMediaFile) {
        const safeFileName = attachedMediaFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `feed/${user.uid}/${Date.now()}-${safeFileName}`;
        setMediaUploadProgress(0);
        mediaUrl = await uploadFileWithProgress(
          firebaseApp,
          storagePath,
          attachedMediaFile,
          (progress) => {
            if (progress.state === 'running' || progress.state === 'success') {
              setMediaUploadProgress(progress.progress);
            }
          },
        );
      }

      const isVideo = attachedMediaType === 'video';
      const isPhoto = attachedMediaType === 'photo';

      await addDoc(collection(firestore, 'feed_posts'), {
        authorId: user.uid,
        authorName,
        authorAvatar,
        authorEmail: user.email || '',
        authorRole: 'Senior 1st XI',
        verified: true,
        category: postCategory,
        styleType: currentStyle,
        badgeText: 'CHAMPION REEL',
        platform: 'TalentGraph',
        content,
        imageUrl: isPhoto ? mediaUrl : null,
        videoUrl: isVideo ? mediaUrl : null,
        videoThumb: null,
        mediaUrl,
        mediaType: attachedMediaType || null,
        videoTitle: isVideo ? 'Verified Match and Drill Reel' : null,
        effect: currentEffect,
        likes: [user.uid],
        likesCount: 1,
        commentsCount: 0,
        recentComments: [],
        createdAt: new Date().toISOString(),
      });

      setPostContent('');
      removeAttachedMedia();
      setCreateSheetOpen(false);
      setSelectedCategory('all');
      showToast('Posted.');
    } catch (error) {
      console.error('Error publishing post:', error);
      showToast('Could not publish post.');
    } finally {
      setIsPublishing(false);
    }
  };

  const selectedCommentPost = commentPostId
    ? realPosts?.find((post) => post.id === commentPostId)
    : undefined;

  const renderFeed = () => (
    <>
      <section className="tg-card tg-stories-card" aria-label="Stories">
        <div className="tg-stories-row">
          <button type="button" className="tg-story" onClick={() => handleOpenCreateSheet('photo')}>
            <span className="tg-story-avatar tg-story-add"><Plus size={22} /></span>
            <span>Add story</span>
          </button>
          {displayStories.map((story, index) => (
            <button
              type="button"
              className="tg-story"
              key={story.id || `story-${index}`}
              onClick={() => {
                setStoryData({ name: story.name, image: story.image, videoUrl: story.videoUrl, caption: story.caption });
                setStoryModalOpen(true);
              }}
            >
              <span className="tg-story-avatar">
                {story.avatar ? <img src={story.avatar} alt="" /> : getInitials(story.name)}
              </span>
              <span>{story.name.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="tg-card tg-create-card" aria-label="Create a post">
        <div className="tg-row">
          <span className="tg-avatar">
            {avatarUrl ? <img src={avatarUrl} alt="" /> : getInitials(avatarName)}
          </span>
          <button
            type="button"
            className="tg-create-input"
            onClick={() => handleOpenCreateSheet()}
          >
            Share a training highlight or match update
          </button>
        </div>
        <div className="tg-create-actions">
          <button type="button" className="tg-btn tg-btn-secondary" onClick={() => handleOpenCreateSheet('photo')}>
            <Camera size={16} /> Photo
          </button>
          <button type="button" className="tg-btn tg-btn-secondary" onClick={() => handleOpenCreateSheet('video')}>
            <Video size={16} /> Video
          </button>
          <span className="tg-grow" />
          <button type="button" className="tg-btn" onClick={() => handleOpenCreateSheet()}>+ Create</button>
        </div>
      </section>

      <div className="tg-chips" role="group" aria-label="Filter feed by category">
        {FEED_CATEGORIES.map((category) => (
          <button
            type="button"
            key={category}
            className={selectedCategory === category ? 'is-active' : ''}
            onClick={() => setSelectedCategory(category)}
          >
            {titleCase(category)}
          </button>
        ))}
      </div>

      <section aria-label="Feed posts">
        {isPostsLoading && (
          <div className="tg-card tg-empty-state">Loading posts...</div>
        )}

        {!isPostsLoading && filteredPosts.length === 0 && (
          <div className="tg-card tg-empty-state">No posts in this category yet.</div>
        )}

        {filteredPosts.map((post) => {
          const isLiked = user ? post.likes?.includes(user.uid) : false;
          const comments = post.recentComments || [];
          const hasVideo = !!(post.videoUrl || post.videoThumb || (post.mediaType === 'video' && post.mediaUrl));
          const videoSource = post.videoUrl || post.mediaUrl || '';
          const videoPoster = post.videoThumb || (post.mediaType === 'video' ? '' : post.mediaUrl || '');
          const hasPhoto = !!(post.imageUrl || (post.mediaType !== 'video' && post.mediaUrl)) && !hasVideo;
          const photoSource = post.imageUrl || post.mediaUrl || '';
          const category = titleCase(post.category || 'football');
          const badgeText = stripEmoji(post.badgeText || 'CHAMPION REEL');

          return (
            <article className="tg-card tg-post-card" key={post.id}>
              {badgeText && (
                <span className="tg-badge"><Trophy size={12} /> {badgeText}</span>
              )}

              <div className="tg-row tg-post-author-row">
                <span className="tg-avatar">
                  {post.authorAvatar
                    ? <img src={post.authorAvatar} alt="" />
                    : getInitials(post.authorName || 'Athlete')}
                </span>
                <span className="tg-grow tg-author-copy">
                  <span className="tg-author-name">
                    {stripEmoji(post.authorName || 'Verified Athlete')}
                    {post.verified !== false && <CheckCircle2 size={16} aria-label="Verified" />}
                  </span>
                  <span className="tg-muted">{stripEmoji(post.authorRole || 'Senior 1st XI')}</span>
                </span>
                <span className="tg-pill">{category}</span>
              </div>

              {post.content && <p className="tg-post-copy">{stripEmoji(post.content)}</p>}

              {hasVideo && (
                <button
                  type="button"
                  className={`tg-media ${videoPoster ? 'has-poster' : ''}`}
                  onClick={() => {
                    setVideoData({
                      title: stripEmoji(post.videoTitle || 'Matchday Video Reel'),
                      src: videoSource,
                      thumb: videoPoster,
                    });
                    setVideoModalOpen(true);
                  }}
                >
                  {videoPoster && <img src={videoPoster} alt="" />}
                  <span className="tg-media-label"><Video size={16} /> Video</span>
                </button>
              )}

              {hasPhoto && (
                <div className="tg-media tg-photo-media">
                  <img
                    src={photoSource}
                    alt="Post media"
                    className={post.effect === 'warm' ? 'tg-filter-warm' : post.effect === 'bw' ? 'tg-filter-bw' : ''}
                  />
                  {post.effect === 'spotlight' && <span className="tg-media-label">Spotlight Effect</span>}
                </div>
              )}

              <div className="tg-post-actions">
                <button
                  type="button"
                  className={isLiked ? 'is-liked' : ''}
                  onClick={() => handleLikeToggle(post.id)}
                  aria-label={isLiked ? 'Unlike post' : 'Like post'}
                >
                  <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
                  {post.likesCount || post.likes?.length || 0}
                </button>
                <button type="button" onClick={() => setCommentPostId(post.id)} aria-label="Open comments">
                  <MessageCircle size={18} />
                  {post.commentsCount || comments.length}
                </button>
                <button type="button" onClick={handleShare} aria-label="Share post">
                  <Share2 size={18} /> Share
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </>
  );

  const renderAnalytics = () => {
    const stats = [
      { label: 'Posts', value: myPosts.length },
      { label: 'Likes received', value: myTotalLikes },
      { label: 'Comments received', value: myTotalComments },
      { label: 'Profile views', value: profileViews?.length || 0 },
    ];
    const communityStats = [
      { label: 'Posts', value: realPosts?.length || 0 },
      { label: 'Creators', value: new Set(realPosts?.map((post) => post.authorId)).size },
      { label: 'Likes', value: realPosts?.reduce((total, post) => total + (post.likesCount || post.likes?.length || 0), 0) || 0 },
      { label: 'Comments', value: realPosts?.reduce((total, post) => total + (post.commentsCount || post.recentComments?.length || 0), 0) || 0 },
    ];

    return (
      <section>
        <h2 className="tg-page-title">Analytics</h2>
        <h3 className="tg-section-title">Your activity</h3>
        <div className="tg-stat-grid">
          {stats.map((stat) => (
            <div className="tg-tile" key={stat.label}>
              <span className="tg-muted">{stat.label}</span>
              <b>{stat.value}</b>
            </div>
          ))}
        </div>
        <h3 className="tg-section-title">Community</h3>
        <div className="tg-stat-grid">
          {communityStats.map((stat) => (
            <div className="tg-tile" key={stat.label}>
              <span className="tg-muted">{stat.label}</span>
              <b>{stat.value}</b>
            </div>
          ))}
        </div>
      </section>
    );
  };

  const renderAlerts = () => (
    <section>
      <h2 className="tg-page-title">Notifications</h2>
      {!user ? (
        <div className="tg-card tg-empty-state">
          <p>Sign in to view notifications.</p>
          <button type="button" className="tg-btn" onClick={() => setLocation('/login')}>Log in</button>
        </div>
      ) : isNotifsLoading ? (
        <div className="tg-card tg-empty-state">Loading notifications...</div>
      ) : !realNotifications?.length ? (
        <div className="tg-card tg-empty-state">No notifications right now.</div>
      ) : (
        realNotifications.map((notification, index) => (
          <div className="tg-card tg-alert-row" key={notification.id || `notification-${index}`}>
            <span className="tg-alert-dot" />
            <span className="tg-grow">
              <b>{stripEmoji(notification.title || notification.actorName || 'Notification')}</b>
              <span className="tg-muted tg-alert-copy">
                {stripEmoji(notification.message || notification.text || notification.body)}
              </span>
            </span>
          </div>
        ))
      )}
    </section>
  );

  const renderTeam = () => (
    <section>
      <h2 className="tg-page-title">Team</h2>
      {activeClubId && activeClub ? (
        <>
          <div className="tg-card tg-team-hero">
            <span className="tg-avatar">
              {activeClub.logoUrl
                ? <img src={activeClub.logoUrl} alt="" />
                : getInitials(activeClub.clubName || 'Club')}
            </span>
            <span className="tg-grow">
              <span className="tg-team-kicker">Your club</span>
              <b className="tg-team-name">{stripEmoji(activeClub.clubName)}</b>
              <span className="tg-muted">{stripEmoji(activeClub.location)}</span>
            </span>
            <span className="tg-pill">Active</span>
          </div>

          {currentAthleteProfile && (
            <>
              <MatchActionCenter athleteProfile={currentAthleteProfile} />
              <AthleteTrainingSessions athleteId={user!.uid} affiliatedClubId={activeClubId} />
            </>
          )}

          <h3 className="tg-section-title">Schedule</h3>
          {upcomingPractices.length || upcomingClubMatches.length ? (
            <>
              {upcomingPractices.map((practice) => (
                <div className="tg-card tg-schedule-row" key={practice.id}>
                  <CalendarDays size={20} />
                  <span className="tg-grow">
                    <b>{stripEmoji(practice.name || 'Training session')}</b>
                    <span className="tg-muted">{practice.time} {practice.location}</span>
                  </span>
                  <span className="tg-pill">Practice</span>
                </div>
              ))}
              {upcomingClubMatches.map((match) => (
                <div className="tg-card tg-schedule-row" key={match.id}>
                  <Trophy size={20} />
                  <span className="tg-grow">
                    <b>vs. {stripEmoji(match.opponent || 'Opponent')}</b>
                    <span className="tg-muted">{match.competition || match.date}</span>
                  </span>
                  <span className="tg-pill">Match</span>
                </div>
              ))}
            </>
          ) : (
            <div className="tg-card tg-muted">No upcoming club events.</div>
          )}

          {recentClubResults.length > 0 && (
            <>
              <h3 className="tg-section-title">Recent results</h3>
              {recentClubResults.map((match) => (
                <div className="tg-card tg-result-row" key={match.id}>
                  <b className="tg-grow">vs {stripEmoji(match.opponent || 'Opponent')}</b>
                  <span className="tg-pill">{stripEmoji(match.score || match.result)}</span>
                </div>
              ))}
            </>
          )}

          <SquadChatWidget clubId={activeClubId} scrollHeight="360px" />
        </>
      ) : user ? (
        <div className="tg-card tg-team-empty">
          <h3>You are not in a club yet</h3>
          <p className="tg-muted">Join a club to get call-ups, your schedule and a coach-verified profile.</p>
          {currentAthleteProfile && (
            <AthleteClubInvitations
              athleteUid={user.uid}
              athleteName={`${currentAthleteProfile.firstName || ''} ${currentAthleteProfile.lastName || ''}`.trim() || 'Athlete'}
              onAccepted={() => setActiveTab('team')}
            />
          )}
        </div>
      ) : (
        <div className="tg-card tg-team-empty">
          <h3>Sign in to see your team</h3>
          <p className="tg-muted">Club schedules, invitations and squad chat are available to connected members.</p>
          <button type="button" className="tg-btn" onClick={() => setLocation('/login')}>Sign in</button>
        </div>
      )}
    </section>
  );

  return (
    <div className="tg-feed-shell" data-theme={isDarkTheme ? 'dark' : 'light'}>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        className="hidden"
        accept="image/*,video/*"
      />

      <header className="tg-feed-header">
        <button type="button" className="tg-logo" onClick={() => setActiveTab('feed')} aria-label="Talent Graph feed">
          TG
        </button>
        <div className="tg-search-wrap">
          <Search size={16} className="tg-search-icon" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder=""
            aria-label="Search feed and athletes"
            className="tg-search"
          />
        </div>
        <button
          type="button"
          className="tg-header-icon"
          onClick={() => setActiveTab('alerts')}
          aria-label={`Notifications${unreadAlertsCount ? `, ${unreadAlertsCount} unread` : ''}`}
        >
          <Bell size={20} />
          {unreadAlertsCount > 0 && <span className="tg-notification-dot" />}
        </button>
        <button
          type="button"
          className="tg-header-avatar"
          onClick={handleProfileClick}
          title={avatarName}
          aria-label={currentUserRole === 'club' ? 'Open club dashboard overview' : 'Open dashboard home'}
        >
          {avatarUrl ? <img src={avatarUrl} alt="" /> : getInitials(avatarName)}
        </button>
      </header>

      <main className="tg-feed-main">
        {activeTab === 'feed' && renderFeed()}
        {activeTab === 'analytics' && renderAnalytics()}
        {activeTab === 'alerts' && renderAlerts()}
        {activeTab === 'team' && renderTeam()}
      </main>

      <nav className="tg-bottom-nav" aria-label="Main navigation">
        <button
          type="button"
          className={`tg-nav-item ${activeTab === 'feed' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('feed')}
        >
          <Menu size={22} />
          <span>Feed</span>
        </button>
        <button type="button" className="tg-nav-item" onClick={() => setLocation('/messages')}>
          <span className="tg-nav-icon-wrap">
            <MessageSquare size={22} />
            {unreadMessagesCount > 0 && (
              <span className="tg-nav-badge">{unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}</span>
            )}
          </span>
          <span>Messages</span>
        </button>
        <button
          type="button"
          className="tg-nav-create"
          onClick={() => handleOpenCreateSheet()}
          aria-label="Create a post"
        >
          <Plus size={26} />
        </button>
        <button
          type="button"
          className={`tg-nav-item ${activeTab === 'analytics' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          <BarChart3 size={22} />
          <span>Analytics</span>
        </button>
        <button
          type="button"
          className={`tg-nav-item ${activeTab === 'team' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('team')}
        >
          <Users size={22} />
          <span>Team</span>
        </button>
      </nav>

      {createSheetOpen && (
        <div className="tg-sheet-overlay" role="dialog" aria-modal="true" aria-labelledby="create-post-title">
          <button type="button" className="tg-sheet-backdrop" onClick={() => setCreateSheetOpen(false)} aria-label="Close create post" />
          <div className="tg-sheet">
            <div className="tg-sheet-header">
              <h2 id="create-post-title">New post</h2>
              <button type="button" onClick={() => setCreateSheetOpen(false)} aria-label="Close"><X size={20} /></button>
            </div>
            <textarea
              rows={3}
              value={postContent}
              onChange={(event) => setPostContent(event.target.value)}
              placeholder="Share a training highlight or match update"
              aria-label="Post content"
            />
            <label className="tg-muted" htmlFor="post-category">Category</label>
            <select
              id="post-category"
              value={postCategory}
              onChange={(event) => setPostCategory(event.target.value as Exclude<FeedCategory, 'all'>)}
            >
              <option value="football">Football</option>
              <option value="training">Training</option>
              <option value="scouting">Scouting</option>
              <option value="basketball">Basketball</option>
            </select>
            <label className="tg-muted">Attach</label>
            <div className="tg-attach-row">
              <button type="button" className="tg-btn tg-btn-secondary" onClick={() => triggerFileInput('photo')}>
                <ImageIcon size={16} /> Photo
              </button>
              <button type="button" className="tg-btn tg-btn-secondary" onClick={() => triggerFileInput('video')}>
                <Video size={16} /> Video
              </button>
            </div>

            {mediaPreview && (
              <div className="tg-media-preview">
                {attachedMediaType === 'video' ? (
                  <video src={mediaPreview} controls />
                ) : (
                  <img
                    src={mediaPreview}
                    alt="Media preview"
                    className={currentEffect === 'warm' ? 'tg-filter-warm' : currentEffect === 'bw' ? 'tg-filter-bw' : ''}
                  />
                )}
                <button type="button" onClick={removeAttachedMedia} aria-label="Remove media"><X size={16} /></button>
              </div>
            )}

            {attachedMediaType === 'photo' && (
              <>
                <label className="tg-muted" htmlFor="photo-effect">Photo effect</label>
                <select
                  id="photo-effect"
                  value={currentEffect}
                  onChange={(event) => setCurrentEffect(event.target.value as typeof currentEffect)}
                >
                  <option value="none">None</option>
                  <option value="spotlight">Spotlight</option>
                  <option value="warm">Warm</option>
                  <option value="bw">Black and white</option>
                </select>
              </>
            )}

            <button
              type="button"
              className="tg-btn tg-submit-button"
              onClick={handlePublishPost}
              disabled={isPublishing}
            >
              {isPublishing
                ? mediaUploadProgress === null
                  ? 'Publishing...'
                  : `Uploading ${mediaUploadProgress}%`
                : 'Post'}
            </button>
          </div>
        </div>
      )}

      {commentPostId && (
        <div className="tg-sheet-overlay" role="dialog" aria-modal="true" aria-labelledby="comments-title">
          <button type="button" className="tg-sheet-backdrop" onClick={() => setCommentPostId(null)} aria-label="Close comments" />
          <div className="tg-sheet">
            <div className="tg-sheet-header">
              <h2 id="comments-title">Comments</h2>
              <button type="button" onClick={() => setCommentPostId(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="tg-comment-list">
              {(selectedCommentPost?.recentComments || []).length === 0 ? (
                <p className="tg-muted">No comments yet.</p>
              ) : (
                (selectedCommentPost?.recentComments || []).map((comment, index) => (
                  <div className="tg-card tg-comment-card" key={comment.id || `comment-${index}`}>
                    <b>{stripEmoji(comment.author)}</b>
                    <p>{stripEmoji(comment.text)}</p>
                  </div>
                ))
              )}
            </div>
            <div className="tg-comment-input-row">
              <input
                value={commentInput}
                onChange={(event) => setCommentInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void handleCommentSubmit();
                }}
                placeholder="Add a comment"
                aria-label="Add a comment"
              />
              <button type="button" className="tg-btn" onClick={handleCommentSubmit} aria-label="Post comment">
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {authPromptOpen && (
        <div className="tg-dialog-overlay" role="dialog" aria-modal="true" aria-labelledby="auth-title">
          <div className="tg-dialog">
            <h2 id="auth-title">Authentication required</h2>
            <p className="tg-muted">Sign in to create posts, share highlights and interact with athletes.</p>
            <div className="tg-dialog-actions">
              <button type="button" className="tg-btn tg-btn-secondary" onClick={() => setAuthPromptOpen(false)}>Cancel</button>
              <button type="button" className="tg-btn" onClick={() => setLocation('/login')}>Log in</button>
            </div>
          </div>
        </div>
      )}

      {videoModalOpen && (
        <div className="tg-dialog-overlay tg-video-dialog" role="dialog" aria-modal="true" aria-label={videoData.title}>
          <div className="tg-dialog">
            <div className="tg-sheet-header">
              <h2>{videoData.title}</h2>
              <button type="button" onClick={() => setVideoModalOpen(false)} aria-label="Close"><X size={20} /></button>
            </div>
            {videoData.src ? (
              <video src={videoData.src} controls autoPlay className="tg-video-player" />
            ) : videoData.thumb ? (
              <img src={videoData.thumb} alt={videoData.title} className="tg-video-player" />
            ) : (
              <p className="tg-muted">Video source unavailable.</p>
            )}
          </div>
        </div>
      )}

      {storyModalOpen && (
        <div className="tg-dialog-overlay tg-story-dialog" role="dialog" aria-modal="true" aria-label={storyData.name}>
          <div className="tg-story-modal">
            <button type="button" className="tg-story-close" onClick={() => setStoryModalOpen(false)} aria-label="Close">
              <X size={20} />
            </button>
            {storyData.videoUrl ? (
              <video src={storyData.videoUrl} controls autoPlay playsInline />
            ) : storyData.image ? (
              <img src={storyData.image} alt={storyData.name} />
            ) : (
              <div className="tg-story-placeholder" />
            )}
            <div className="tg-story-caption">
              <b>{stripEmoji(storyData.name)}</b>
              <p>{stripEmoji(storyData.caption)}</p>
            </div>
          </div>
        </div>
      )}

      {toastMsg && <div className="tg-toast" role="status">{stripEmoji(toastMsg)}</div>}
    </div>
  );
}
