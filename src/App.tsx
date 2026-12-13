import { useCallback, useEffect, useState } from 'react';
import {
  ActiveUser,
  ActivityProgressRecord,
  AssessmentDomain,
  AssessmentSessionRecord,
  ChildProfile,
  HandwritingAnalysisRecord,
  LearningActivityType,
  PageRoute,
  QuestAssignment,
  UserRole,
} from './types/app';
import {
  BackendDisconnectedError,
  fetchChildOverview,
  fetchCurrentUser,
  logoutSession,
  performShopAction,
  markChildQuestReceived,
  startChildQuest,
  submitChildAssessment,
  submitHandwritingAnalysis,
  retryHandwritingAnalysis,
  submitLearningActivity,
} from './services/apiService';
import { ASSET_PATHS } from './data/sampleData';
import { TopNav } from './components/TopNav';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { GetStartedPage } from './pages/GetStartedPage';
import { TeacherLoginPage, TeacherRegisterPage } from './pages/auth/TeacherAuthPages';
import { ParentLoginPage, ParentRegisterPage } from './pages/auth/ParentAuthPages';
import { ChildLoginPage, ChildRegisterPage } from './pages/auth/ChildAuthPages';
import { ChildDashboardPage } from './pages/ChildDashboardPage';
import { ReadingQuestPage } from './pages/quests/ReadingQuestPage';
import { WordRecognitionQuestPage } from './pages/quests/WordRecognitionQuestPage';
import { SpellingQuestPage } from './pages/quests/SpellingQuestPage';
import { HandwritingQuestPage } from './pages/quests/HandwritingQuestPage';
import { RewardsShopPage } from './pages/quests/RewardsShopPage';
import { ParentDashboardPage } from './pages/ParentDashboardPage';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage';
import { AssessmentsHubPage } from './pages/AssessmentsHubPage';
import { ActivitiesHubPage } from './pages/ActivitiesHubPage';
import { ResultsReportPage } from './pages/ResultsReportPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { FloatingFoxVoiceGuide } from './components/FloatingFoxVoiceGuide';
import { getQuestActivityType } from './services/screeningObservations';

export default function App() {
  // Initially show only the Home Page per requirements
  const [route, setRoute] = useState<PageRoute>('home');
  const [activeUser, setActiveUser] = useState<ActiveUser | null>(null);
  const [childAssessments, setChildAssessments] = useState<AssessmentSessionRecord[]>([]);
  const [childHandwriting, setChildHandwriting] = useState<HandwritingAnalysisRecord[]>([]);
  const [childActivities, setChildActivities] = useState<ActivityProgressRecord[]>([]);
  const [childAssignments, setChildAssignments] = useState<QuestAssignment[]>([]);
  const [childBackendDisconnected, setChildBackendDisconnected] = useState(false);
  const [selectedReportChildId, setSelectedReportChildId] = useState<string | null>(null);
  const [selectedAiChildId, setSelectedAiChildId] = useState<string | null>(null);
  const [selectedActivityType, setSelectedActivityType] = useState<LearningActivityType | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [route]);

  const loadChildOverview = useCallback(async () => {
    setChildBackendDisconnected(false);
    try {
      const overview = await fetchChildOverview();
      setActiveUser(overview.child);
      setChildAssessments(overview.assessments);
      setChildHandwriting(overview.handwritingAnalyses);
      setChildActivities(overview.activityProgress);
      setChildAssignments(overview.assignments);
    } catch (err) {
      if (err instanceof BackendDisconnectedError) {
        setChildBackendDisconnected(true);
      }
    }
  }, []);

  // Restore authenticated session across page refreshes via HttpOnly cookie
  useEffect(() => {
    let mounted = true;
    const restoreSession = async () => {
      try {
        const user = await fetchCurrentUser();
        if (!mounted || !user) return;
        setActiveUser(user);
        if (user.role === 'child') {
          setRoute('child-dashboard');
          void loadChildOverview();
        } else if (user.role === 'parent') {
          setRoute('parent-dashboard');
        } else {
          setRoute('teacher-dashboard');
        }
      } catch {
        // Stay on Home Page if no valid session or server unreachable
      }
    };
    void restoreSession();
    return () => {
      mounted = false;
    };
  }, [loadChildOverview]);

  const handleNavigate = (nextRoute: PageRoute) => {
    setRoute(nextRoute);
  };

  const handleAuthSuccess = (user: ActiveUser) => {
    setActiveUser(user);
    if (user.role === 'child') {
      setRoute('child-dashboard');
      void loadChildOverview();
    } else if (user.role === 'parent') {
      setRoute('parent-dashboard');
    } else {
      setRoute('teacher-dashboard');
    }
  };

  const handleSelectRoleLogin = (role: UserRole) => {
    if (role === 'teacher') setRoute('login-teacher');
    else if (role === 'parent') setRoute('login-parent');
    else setRoute('login-child');
  };

  const handleStartAdventure = () => {
    if (activeUser && activeUser.role === 'child') {
      setRoute('child-dashboard');
      return;
    }
    setRoute('login-child');
  };

  const handleSignOut = async () => {
    try {
      await logoutSession();
    } catch {
      // Proceed clearing client state even if offline
    }
    setActiveUser(null);
    setChildAssessments([]);
    setChildHandwriting([]);
    setChildActivities([]);
    setChildAssignments([]);
    setSelectedReportChildId(null);
    setSelectedAiChildId(null);
    setChildBackendDisconnected(false);
    setRoute('home');
  };

  const handleQuestComplete = async (
    domain: AssessmentDomain,
    scorePct: number,
    starsEarned: number,
    coinsEarned: number,
    avgResponseMs: number,
    errorPatterns: string[]
  ) => {
    if (activeUser && activeUser.role === 'child') {
      try {
        const updated = await submitChildAssessment({
          domain,
          scorePct,
          starsEarned,
          coinsEarned,
          avgResponseMs,
          errorPatterns,
        });
        setActiveUser(updated.child);
        setChildAssessments(updated.assessments);
        setChildHandwriting(updated.handwritingAnalyses);
        setChildActivities(updated.activityProgress);
        setChildAssignments(updated.assignments);
        setChildBackendDisconnected(false);
      } catch (err) {
        if (err instanceof BackendDisconnectedError) {
          setChildBackendDisconnected(true);
        }
      }
    }
    setRoute('child-dashboard');
  };

  const handleSaveHandwritingSample = async (
    payload: Parameters<typeof submitHandwritingAnalysis>[0]
  ): Promise<HandwritingAnalysisRecord | void> => {
    if (activeUser?.role !== 'child') return;
    const updated = await submitHandwritingAnalysis(payload);
    setActiveUser(updated.child);
    setChildAssessments(updated.assessments);
    setChildHandwriting(updated.handwritingAnalyses);
    setChildActivities(updated.activityProgress);
    setChildAssignments(updated.assignments);
    return updated.analysis;
  };

  const handleRetryHandwritingAnalysis = async (
    analysisId: string
  ): Promise<HandwritingAnalysisRecord> => {
    if (activeUser?.role !== 'child') throw new Error('Child login required.');
    const updated = await retryHandwritingAnalysis(analysisId);
    setChildHandwriting((previous) =>
      [updated.analysis, ...previous.filter((record) => record.id !== updated.analysis.id)]
    );
    return updated.analysis;
  };

  const handleShopAction = async (itemId: string) => {
    if (activeUser && activeUser.role === 'child') {
      try {
        const res = await performShopAction(itemId);
        setActiveUser(res.child);
        setChildBackendDisconnected(false);
      } catch (err) {
        if (err instanceof BackendDisconnectedError) {
          setChildBackendDisconnected(true);
        }
      }
    }
  };

  const handleAssignmentReceived = async (assignmentId: string) => {
    try {
      const { assignment } = await markChildQuestReceived(assignmentId);
      setChildAssignments((previous) =>
        previous.map((item) => (item.id === assignment.id ? assignment : item))
      );
    } catch (error) {
      if (error instanceof BackendDisconnectedError) setChildBackendDisconnected(true);
      throw error;
    }
  };

  const handleStartAssignment = async (assignmentId: string, domain: AssessmentDomain) => {
    const { assignment } = await startChildQuest(assignmentId);
    setChildAssignments((previous) =>
      previous.map((item) => (item.id === assignment.id ? assignment : item))
    );
    setSelectedAssignmentId(assignmentId);
    setSelectedActivityType(getQuestActivityType(domain));
    setRoute('activities-hub');
  };

  const activeChild: ChildProfile | null =
    activeUser?.role === 'child' ? activeUser : null;

  const dashboardRouteForUser: PageRoute =
    activeUser?.role === 'teacher'
      ? 'teacher-dashboard'
      : activeUser?.role === 'parent'
        ? 'parent-dashboard'
        : 'child-dashboard';

  return (
    <div className="relative min-h-screen flex flex-col text-[#1E293B]">
      {/* Playful Storybook Sky & Hills Backdrop */}
      <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#FFF9ED]">
        <img
          src={ASSET_PATHS.woodlandSkyBg}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FFFDF7]/60 via-[#FFF9ED]/50 to-[#E0F2FE]/55" />
      </div>

      <TopNav
        currentRoute={route}
        activeUser={activeUser}
        onNavigate={handleNavigate}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage
            onStartAdventure={handleStartAdventure}
            onGetStarted={() => handleNavigate('get-started')}
            onNavigate={handleNavigate}
          />
        )}

        {route === 'about' && (
          <AboutPage
            onStartAdventure={handleStartAdventure}
            onGetStarted={() => handleNavigate('get-started')}
          />
        )}

        {route === 'get-started' && (
          <GetStartedPage
            onSelectRoleLogin={handleSelectRoleLogin}
            onNavigate={handleNavigate}
          />
        )}

        {route === 'login-teacher' && (
          <TeacherLoginPage onNavigate={handleNavigate} onAuthSuccess={handleAuthSuccess} />
        )}
        {route === 'register-teacher' && (
          <TeacherRegisterPage onNavigate={handleNavigate} onAuthSuccess={handleAuthSuccess} />
        )}

        {route === 'login-parent' && (
          <ParentLoginPage onNavigate={handleNavigate} onAuthSuccess={handleAuthSuccess} />
        )}
        {route === 'register-parent' && (
          <ParentRegisterPage onNavigate={handleNavigate} onAuthSuccess={handleAuthSuccess} />
        )}

        {route === 'login-child' && (
          <ChildLoginPage onNavigate={handleNavigate} onAuthSuccess={handleAuthSuccess} />
        )}
        {route === 'register-child' && (
          <ChildRegisterPage onNavigate={handleNavigate} onAuthSuccess={handleAuthSuccess} />
        )}

        {route === 'child-dashboard' &&
          (activeChild ? (
            <ChildDashboardPage
              child={activeChild}
              assessments={childAssessments}
              activityProgress={childActivities}
              handwritingCount={childHandwriting.length}
              assignments={childAssignments}
              backendDisconnected={childBackendDisconnected}
              onRetrySync={() => void loadChildOverview()}
              onNavigate={handleNavigate}
              onStartActivity={(activityType) => {
                setSelectedAssignmentId(null);
                setSelectedActivityType(activityType);
                handleNavigate('activities-hub');
              }}
              onMarkAssignmentReceived={handleAssignmentReceived}
              onStartAssignment={handleStartAssignment}
            />
          ) : (
            <GetStartedPage
              onSelectRoleLogin={handleSelectRoleLogin}
              onNavigate={handleNavigate}
            />
          ))}

        {route === 'assessments-hub' &&
          (activeChild ? (
            <AssessmentsHubPage
              child={activeChild}
              handwritingAnalyses={childHandwriting}
              onBack={() => handleNavigate('child-dashboard')}
              onSaveHandwritingSample={handleSaveHandwritingSample}
              onRetryHandwritingAnalysis={handleRetryHandwritingAnalysis}
              onSubmitAssessment={async (payload) => {
                const updated = await submitChildAssessment(payload);
                setActiveUser(updated.child);
                setChildAssessments(updated.assessments);
                setChildHandwriting(updated.handwritingAnalyses);
                setChildActivities(updated.activityProgress);
                setChildAssignments(updated.assignments);
              }}
            />
          ) : (
            <GetStartedPage
              onSelectRoleLogin={handleSelectRoleLogin}
              onNavigate={handleNavigate}
            />
          ))}

        {route === 'activities-hub' &&
          (activeChild ? (
            <ActivitiesHubPage
              child={activeChild}
              activityProgress={childActivities}
              initialActivityType={selectedActivityType}
              assignmentId={selectedAssignmentId}
              onBack={() => handleNavigate('child-dashboard')}
              onNavigate={handleNavigate}
              onSubmitActivity={async (payload) => {
                const updated = await submitLearningActivity(payload);
                setSelectedAssignmentId(null);
                setActiveUser(updated.child);
                setChildAssessments(updated.assessments);
                setChildHandwriting(updated.handwritingAnalyses);
                setChildActivities(updated.activityProgress);
                setChildAssignments(updated.assignments);
              }}
            />
          ) : (
            <GetStartedPage
              onSelectRoleLogin={handleSelectRoleLogin}
              onNavigate={handleNavigate}
            />
          ))}

        {route === 'quest-reading' && (
          <ReadingQuestPage
            onBack={() => handleNavigate('child-dashboard')}
            onComplete={(score, stars, coins, ms, errs) =>
              void handleQuestComplete('reading', score, stars, coins, ms, errs)
            }
          />
        )}

        {route === 'quest-recognition' && (
          <WordRecognitionQuestPage
            onBack={() => handleNavigate('child-dashboard')}
            onComplete={(score, stars, coins, ms, errs) =>
              void handleQuestComplete('recognition', score, stars, coins, ms, errs)
            }
          />
        )}

        {route === 'quest-spelling' && (
          <SpellingQuestPage
            onBack={() => handleNavigate('child-dashboard')}
            onComplete={(score, stars, coins, ms, errs) =>
              void handleQuestComplete('spelling', score, stars, coins, ms, errs)
            }
          />
        )}

        {route === 'quest-handwriting' && (
          <HandwritingQuestPage
            child={activeChild}
            handwritingAnalyses={childHandwriting}
            onBack={() => handleNavigate('child-dashboard')}
            onSaveHandwritingSample={handleSaveHandwritingSample}
            onRetryHandwritingAnalysis={handleRetryHandwritingAnalysis}
          />
        )}

        {route === 'rewards-shop' &&
          (activeChild ? (
            <RewardsShopPage
              child={activeChild}
              onBack={() => handleNavigate('child-dashboard')}
              onBuyOrEquip={(itemId) => void handleShopAction(itemId)}
            />
          ) : (
            <GetStartedPage
              onSelectRoleLogin={handleSelectRoleLogin}
              onNavigate={handleNavigate}
            />
          ))}

        {route === 'parent-dashboard' &&
          (activeUser?.role === 'parent' ? (
            <ParentDashboardPage
              parent={activeUser}
              onPlayChildQuest={(child) => {
                setActiveUser(child);
                setRoute('child-dashboard');
                void loadChildOverview();
              }}
              onNavigate={handleNavigate}
              onOpenChildReport={(childId) => {
                setSelectedReportChildId(childId);
                setRoute('results-report');
              }}
            />
          ) : (
            <GetStartedPage
              onSelectRoleLogin={handleSelectRoleLogin}
              onNavigate={handleNavigate}
            />
          ))}

        {route === 'teacher-dashboard' &&
          (activeUser?.role === 'teacher' ? (
            <TeacherDashboardPage
              teacher={activeUser}
              onNavigate={handleNavigate}
              onOpenStudentReport={(studentId) => {
                setSelectedReportChildId(studentId);
                setRoute('results-report');
              }}
            />
          ) : (
            <GetStartedPage
              onSelectRoleLogin={handleSelectRoleLogin}
              onNavigate={handleNavigate}
            />
          ))}

        {route === 'results-report' &&
          (activeUser ? (
            <ResultsReportPage
              activeUser={activeUser}
              childAssessments={childAssessments}
              childHandwriting={childHandwriting}
              childActivities={childActivities}
              initialSelectedChildId={selectedReportChildId}
              onBack={() => handleNavigate(dashboardRouteForUser)}
              onOpenAiAssistant={(childId) => {
                setSelectedAiChildId(childId || null);
                handleNavigate('ai-assistant');
              }}
              onStartActivity={(activityType) => {
                setSelectedActivityType(activityType);
                handleNavigate('activities-hub');
              }}
            />
          ) : (
            <GetStartedPage
              onSelectRoleLogin={handleSelectRoleLogin}
              onNavigate={handleNavigate}
            />
          ))}

        {route === 'ai-assistant' && (
          <AiAssistantPage
            activeUser={activeUser}
            initialChildId={selectedAiChildId}
            onBack={() => handleNavigate(activeUser ? dashboardRouteForUser : 'home')}
          />
        )}
      </main>

      <FloatingFoxVoiceGuide
        activeUser={activeUser}
        currentRoute={route}
        childAssessments={childAssessments}
        childActivities={childActivities}
        childAssignments={childAssignments}
      />

      <footer className="border-t-2 border-[#FDE68A]/70 bg-[#FFF9ED]/88 backdrop-blur-md mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#475569]">
          <p className="font-display font-bold text-[#1E293B]">
            Dyslexia Detect AI – Smart Screening and Learning Support
          </p>
          <div className="flex items-center gap-6 font-display font-semibold">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="hover:text-[#EA580C] cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('about')}
              className="hover:text-[#EA580C] cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('get-started')}
              className="hover:text-[#EA580C] cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
