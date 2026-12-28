import { useEffect } from 'react';
import { advance, useFrame } from '@react-three/fiber';
import { useStore } from 'zustand';
import { stage, sun } from '../game/core.ts';
import { ui } from '../game/state.ts';
import { partM, skyM } from '../game/materials.ts';
import { flagG, grassI, groundM, plantG, propG, tankG, troopG, waterM } from '../game/world.ts';
import { tick } from '../game/loop.ts';

function Light() {
  return (
    <>
      <primitive object={sun} />
      <primitive object={sun.target} />
    </>
  );
}
function Terrain() {
  return (
    <>
      <primitive object={skyM} />
      <primitive object={groundM} />
      <primitive object={waterM} />
    </>
  );
}
function Scenery() {
  return (
    <>
      <primitive object={propG} />
      <primitive object={plantG} />
      <primitive object={grassI} />
      <primitive object={flagG} />
    </>
  );
}
// troopG holds the instanced soldiers, guns, debris and tracers. fx.ts adds and removes tanks in tankG
function Battle() {
  return (
    <>
      <primitive object={troopG} />
      <primitive object={tankG} />
      <primitive object={partM} />
    </>
  );
}

// Priority 1 turns off R3F's own rendering: draw() in pipeline.ts renders every pass.
// advance() takes seconds, tick() the milliseconds that requestAnimationFrame gives
function Loop() {
  const lost = useStore(ui, (s) => s.lost);
  useFrame(({ clock }) => tick(clock.elapsedTime * 1000), 1);
  useEffect(() => {
    if (lost) return undefined;
    let id = 0;
    const go = (now: number) => {
      advance(now / 1000);
      id = requestAnimationFrame(go);
    };
    id = requestAnimationFrame(go);
    return () => cancelAnimationFrame(id);
  }, [lost]);
  return null;
}
const mountScene = () =>
  stage.render(
    <>
      <Light />
      <Terrain />
      <Scenery />
      <Battle />
      <Loop />
    </>,
  );

export { mountScene };
