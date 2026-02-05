import { useEffect, useCallback, useRef } from 'react';
import { useAppStore } from '../store/useAppStore';
import { esp32Service } from '../services/esp32.service';
import { MOVEMENT_COMMANDS } from '../config/esp32.config';
import type { MovementKey } from '../config/esp32.config';
import type { Direction } from '../types';

export const useKeyboardControls = () => {
  const { setActiveKey, activeKeys } = useAppStore();
  // Use array instead of Set for consistency with store
  const activeKeysRef = useRef<string[]>([]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const key = event.key.toUpperCase() as MovementKey;
      
      // Prevent default for arrow keys to avoid page scrolling
      if (['ARROWUP', 'ARROWDOWN', 'ARROWLEFT', 'ARROWRIGHT'].includes(key)) {
        event.preventDefault();
      }
      
      // Check if this is a movement key
      if (key in MOVEMENT_COMMANDS && !activeKeysRef.current.includes(key)) {
        activeKeysRef.current = [...activeKeysRef.current, key];
        setActiveKey(key, true);
        
        const command = MOVEMENT_COMMANDS[key];
        const direction = command.toLowerCase() as Direction;
        esp32Service.move(direction);
      }
    },
    [setActiveKey]
  );

  const handleKeyUp = useCallback(
    (event: KeyboardEvent) => {
      const key = event.key.toUpperCase() as MovementKey;
      
      if (key in MOVEMENT_COMMANDS && activeKeysRef.current.includes(key)) {
        activeKeysRef.current = activeKeysRef.current.filter(k => k !== key);
        setActiveKey(key, false);
        
        // Stop if no movement keys are pressed
        if (activeKeysRef.current.length === 0) {
          esp32Service.stop();
        }
      }
    },
    [setActiveKey]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  return { activeKeys };
};
