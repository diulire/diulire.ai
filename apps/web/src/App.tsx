import React, { useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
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

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || '页面渲染出现异常' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="dl-wrap" style={{ paddingTop: 64 }}>
          <div className="dl-card" style={{ padding: 28, textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 8px' }}>页面加载遇到一点问题</h2>
            <p style={{ color: 'var(--ink-2)', margin: '0 0 18px' }}>{this.state.message}</p>
            <button
              type="button"
              className="dl-btn rose sm"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '#/';
              }}
            >
              返回首页
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <AppProvider>
        <ShellLayout>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/jiedu" element={<JieduPage />} />
              <Route path="/article/:slug" element={<ArticleDetailPage />} />
              <Route path="/daily" element={<DailyPage />} />
              <Route path="/daily/:date" element={<DailyPage />} />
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
          </ErrorBoundary>
        </ShellLayout>
        <AuthModal />
        <CommandPalette />
        <SubscribeModal />
      </AppProvider>
    </HashRouter>
  );
}
