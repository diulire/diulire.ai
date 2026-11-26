import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ShellLayout } from './components/ShellLayout';
import { AuthModal } from './components/AuthModal';
import { CommandPalette } from './components/CommandPalette';
import { SubscribeModal } from './components/SubscribeModal';
import { HomePage } from './pages/HomePage';
import { JieduPage } from './pages/JieduPage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { DailyPage } from './pages/DailyPage';
import { WeeklyPage } from './pages/WeeklyPage';
import { TopicDetailPage, TopicsPage } from './pages/TopicsPage';
import { PodcastPage } from './pages/PodcastPage';
import { TutorialsPage } from './pages/TutorialsPage';
import { InspirationsPage } from './pages/InspirationsPage';
import { AskPage } from './pages/AskPage';
import { ShelfPage } from './pages/ShelfPage';
import { StudioPage } from './pages/StudioPage';
import { EnterprisePage } from './pages/EnterprisePage';
import { MembershipPage } from './pages/MembershipPage';

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <ShellLayout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/jiedu" element={<JieduPage />} />
            <Route path="/article/:slug" element={<ArticleDetailPage />} />
            <Route path="/daily" element={<DailyPage />} />
            <Route path="/weekly" element={<WeeklyPage />} />
            <Route path="/weekly/:code" element={<WeeklyPage />} />
            <Route path="/topics" element={<TopicsPage />} />
            <Route path="/topics/:slug" element={<TopicDetailPage />} />
            <Route path="/podcast" element={<PodcastPage />} />
            <Route path="/tutorials" element={<TutorialsPage />} />
            <Route path="/inspirations" element={<InspirationsPage />} />
            <Route path="/ask" element={<AskPage />} />
            <Route path="/shelf" element={<ShelfPage />} />
            <Route path="/studio" element={<StudioPage />} />
            <Route path="/enterprise" element={<EnterprisePage />} />
            <Route path="/membership" element={<MembershipPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </ShellLayout>
        <AuthModal />
        <CommandPalette />
        <SubscribeModal />
      </AppProvider>
    </BrowserRouter>
  );
}
