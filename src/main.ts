import { GameEngine } from './game/GameEngine';
import { createNewSave, loadSavedGame } from './game/SaveManager';
import { UIManager } from './ui/UIManager';

function bootstrap(): void {
  const container = document.getElementById('canvas-container')!;
  const existingSave = loadSavedGame();
  const initialSave = existingSave ?? createNewSave();

  let ui!: UIManager;

  const engine = new GameEngine(container, initialSave, {
    onToast: (msg, color) => ui?.showToast(msg, color),
    onOpenModal: (kind, payload) => ui?.openModal(kind, payload),
    onConfirmNewWorld: (loseName, loseBag, onConfirm) =>
      ui?.openConfirmNewWorld(loseName, loseBag, onConfirm),
    onWinKaiwan: () => ui?.openWinScreen(),
    onHudDirty: () => ui?.refreshHud()
  });

  ui = new UIManager(engine);

  // A new game starts with the page where you choose how Morgan looks!
  if (!existingSave) {
    ui.openModal('character_creator', { fromMirror: false });
  }

  window.addEventListener('resize', () => {
    engine.handleResize(container.clientWidth, container.clientHeight);
  });

  let lastTime = performance.now();
  const tick = (now: number) => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    engine.update(dt);
    ui.updateCompassLive();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // Register offline Service Worker when served over HTTP(S)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

bootstrap();
