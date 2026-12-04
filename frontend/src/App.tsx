import { useState, useEffect, useRef } from 'react';
import { SplashScreen } from './components/SplashScreen';
import { Header } from './components/Header';
import { ModuleSelector } from './components/ModuleSelector';
import { ARCameraView } from './components/ARCameraView';
import { audioJuice } from './utils/audioJuice';
import { MissionPanel, ProfilePanel, Toaster } from './game/GameUI';
import { progress, getProgress } from './game/progress';
import type { Mission } from './game/missions';
import { registerNotificationWorker } from './game/notify';
import { TeacherView } from './teacher/TeacherView';
import { ClassBanner, JoinClassModal } from './classroom/JoinClass';
import { useClassLink } from './classroom/studentLink';

type ViewMode = 'splash' | 'menu' | 'camera' | 'teacher';

function parseInitialRoute(): { view: ViewMode; moduleId: string | null } {
  if (typeof window === 'undefined') return { view: 'splash', moduleId: null };
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.replace(/^#\/?/, '');
  const parts = hash.split('/');

  if (params.has('docente') || parts[0] === 'teacher') {
    return { view: 'teacher', moduleId: null };
  }
  if (parts[0] === 'camera' && parts[1]) {
    return { view: 'camera', moduleId: parts[1] };
  }
  if (parts[0] === 'menu' || params.has('sala')) {
    return { view: 'menu', moduleId: null };
  }
  return { view: 'splash', moduleId: null };
}

const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
const INITIAL_JOIN = params.get('sala');

export function App() {
  const initialRoute = parseInitialRoute();
  const [currentView, setCurrentView] = useState<ViewMode>(initialRoute.view);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(initialRoute.moduleId);
  const [joinCode, setJoinCode] = useState<string | null>(INITIAL_JOIN);
  const classLink = useClassLink();
  const [showProfile, setShowProfile] = useState(false);
  const [showMissions, setShowMissions] = useState(false);

  // Referencias para que el listener popstate siempre lea el estado actualizado
  const showProfileRef = useRef(showProfile);
  showProfileRef.current = showProfile;
  const showMissionsRef = useRef(showMissions);
  showMissionsRef.current = showMissions;
  const joinCodeRef = useRef(joinCode);
  joinCodeRef.current = joinCode;

  // Navegación con historial del navegador (permite botón Atrás y gestos móviles)
  const navigate = (newView: ViewMode, moduleId: string | null = null, replace = false) => {
    let hash = '#/';
    if (newView === 'menu') hash = '#/menu';
    else if (newView === 'camera' && moduleId) hash = `#/camera/${moduleId}`;
    else if (newView === 'teacher') hash = '#/teacher';

    const state = { view: newView, moduleId };
    if (replace) {
      window.history.replaceState(state, '', hash);
    } else {
      window.history.pushState(state, '', hash);
    }
    setCurrentView(newView);
    setActiveModuleId(moduleId);
  };

  useEffect(() => {
    // Inicializar el estado de la primera pantalla en el historial
    const init = parseInitialRoute();
    const initHash =
      init.view === 'menu'
        ? '#/menu'
        : init.view === 'camera' && init.moduleId
          ? `#/camera/${init.moduleId}`
          : init.view === 'teacher'
            ? '#/teacher'
            : '#/';
    window.history.replaceState({ view: init.view, moduleId: init.moduleId }, '', initHash);

    const onPopState = (e: PopStateEvent) => {
      // 1. Si hay un modal abierto (Perfil, Misiones, Unirse), cerrarlo sin salir de la vista
      if (showProfileRef.current) {
        setShowProfile(false);
        return;
      }
      if (showMissionsRef.current) {
        setShowMissions(false);
        return;
      }
      if (joinCodeRef.current !== null) {
        setJoinCode(null);
        return;
      }

      // 2. Transición entre pantallas de la aplicación
      const state = e.state as { view?: ViewMode; moduleId?: string | null } | null;
      if (state?.view) {
        setCurrentView(state.view);
        setActiveModuleId(state.moduleId ?? null);
      } else {
        const parsed = parseInitialRoute();
        setCurrentView(parsed.view);
        setActiveModuleId(parsed.moduleId);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (getProgress().settings.nativeNotifications) void registerNotificationWorker();
  }, []);

  // Robust Dark Mode / Day Mode with system detection and persistence
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('paperlab-theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      localStorage.setItem('paperlab-theme', 'dark');
    } else {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      localStorage.setItem('paperlab-theme', 'light');
    }
  }, [isDarkMode]);

  const toggleTheme = () => {
    audioJuice.playTap();
    setIsDarkMode((prev) => !prev);
  };

  const handleEnterFromSplash = () => {
    navigate('menu');
  };

  const handleSelectModule = (moduleId: string) => {
    navigate('camera', moduleId);
  };

  const handleStartMission = (m: Mission) => {
    audioJuice.playTap();
    progress.setActiveMission(m.id);
    setShowMissions(false);
    navigate('camera', m.module);
  };

  const openJoin = () => {
    audioJuice.playTap();
    window.history.pushState({ modal: 'join' }, '', window.location.hash);
    setJoinCode('');
  };

  const handleJoined = (module: string) => {
    setJoinCode(null);
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
    navigate('camera', module, true);
  };

  const openTeacher = () => {
    audioJuice.playPaperFlip();
    navigate('teacher');
  };

  const handleGoHome = () => {
    if (typeof window !== 'undefined' && window.history.length > 1 && currentView !== 'menu') {
      window.history.back();
    } else {
      navigate('menu');
    }
  };

  const handleGoSplash = () => {
    audioJuice.playPaperFlip();
    if (typeof window !== 'undefined' && window.history.length > 1 && currentView !== 'splash') {
      window.history.back();
    } else {
      navigate('splash');
    }
  };

  const openProfile = () => {
    window.history.pushState({ modal: 'profile' }, '', window.location.hash);
    setShowProfile(true);
  };

  const openMissions = () => {
    window.history.pushState({ modal: 'missions' }, '', window.location.hash);
    setShowMissions(true);
  };

  return (
    <div className="relative min-h-screen bg-[var(--bg-ground)] text-[var(--text-primary)] flex flex-col font-sans transition-colors duration-300">
      {currentView === 'splash' ? (
        <SplashScreen
          onEnter={handleEnterFromSplash}
          onTeacher={openTeacher}
          onJoinClass={openJoin}
          isDarkMode={isDarkMode}
          onToggleTheme={toggleTheme}
        />
      ) : (
        <>
          <Header
            currentModule={activeModuleId}
            onGoHome={handleGoHome}
            onGoSplash={handleGoSplash}
            isDarkMode={isDarkMode}
            onToggleTheme={toggleTheme}
            onOpenProfile={openProfile}
            teacherMode={currentView === 'teacher'}
            inClass={classLink.step === 'joined'}
            onJoinClass={openJoin}
            onTeacher={openTeacher}
          />
          {currentView !== 'teacher' && <ClassBanner />}

          <main className="flex-1 flex flex-col">
            {currentView === 'menu' && (
              <ModuleSelector
                onSelectModule={handleSelectModule}
                onStartMission={handleStartMission}
                onOpenMissions={openMissions}
              />
            )}

            {currentView === 'teacher' && <TeacherView onExit={handleGoSplash} />}

            {currentView === 'camera' && activeModuleId && (
              <ARCameraView
                moduleId={activeModuleId}
                onBack={handleGoHome}
              />
            )}

          </main>
        </>
      )}
      <Toaster />
      {joinCode !== null && (
        <JoinClassModal
          initialCode={joinCode}
          onClose={() => {
            if (window.history.state?.modal === 'join') {
              window.history.back();
            } else {
              setJoinCode(null);
            }
          }}
          onJoined={handleJoined}
        />
      )}
      {showProfile && (
        <ProfilePanel
          onClose={() => {
            if (window.history.state?.modal === 'profile') {
              window.history.back();
            } else {
              setShowProfile(false);
            }
          }}
        />
      )}
      {showMissions && (
        <MissionPanel
          onClose={() => {
            if (window.history.state?.modal === 'missions') {
              window.history.back();
            } else {
              setShowMissions(false);
            }
          }}
          onStart={handleStartMission}
        />
      )}
    </div>
  );
}

export default App;
