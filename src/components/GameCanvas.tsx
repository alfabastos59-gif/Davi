import React, { useEffect, useRef } from 'react';
import { createDaviPhaserGame } from '../game/config/createGame';

export const GameCanvas: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const handle = createDaviPhaserGame(el);
    return () => {
      handle.destroy();
    };
  }, []);

  return <div ref={mountRef} className="fixed inset-0 z-0 w-full h-full overflow-hidden" />;
};
