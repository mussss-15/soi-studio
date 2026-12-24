import { useEffect } from 'react';
import { useStudioStore } from './store/useStudioStore';
import { audioEngine } from './audio/AudioEngine';
import { TopBar } from './components/common/TopBar';
import { EasyModeView } from './components/easy/EasyModeView';
import { ProModeView } from './components/pro/ProModeView';
import { ExportModal } from './components/common/ExportModal';
import { ToastBanner } from './components/common/ToastBanner';

export function App() {
  const mode = useStudioStore((s) => s.mode);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if (e.code === 'Space' && !isInput) {
        e.preventDefault();
        void audioEngine.togglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isInput) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#101114] text-[#F2F0EB]">
      <TopBar />
      {mode === 'easy' ? <EasyModeView /> : <ProModeView />}
      <ExportModal />
      <ToastBanner />
    </div>
  );
}

export default App;
