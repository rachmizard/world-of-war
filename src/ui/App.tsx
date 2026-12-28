import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { useStore } from 'zustand';
import { ui } from '../game/state.ts';
import { Hud } from './Hud.tsx';
import { Menu } from './Menu.tsx';

function App() {
  const mode = useStore(ui, (s) => s.mode);
  const lost = useStore(ui, (s) => s.lost);
  return (
    <>
      {mode !== 'menu' && !lost && <Hud />}
      {(mode !== 'play' || lost) && <Menu />}
    </>
  );
}
const mountUi = () =>
  createRoot(document.getElementById('ui')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

export { mountUi };
