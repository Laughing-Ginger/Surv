import React, { useCallback } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { esp32Service } from '../../services/esp32.service';
import type { Direction } from '../../types';

interface ControlButtonProps {
  direction: Direction;
  icon: React.ReactNode;
  isActive: boolean;
  onPress: (direction: Direction) => void;
  onRelease: () => void;
  className?: string;
}

const ArrowIcon: React.FC<{ rotation?: number }> = ({ rotation = 0 }) => (
  <svg 
    className="w-5 h-5" 
    fill="none" 
    viewBox="0 0 24 24" 
    stroke="currentColor"
    style={{ transform: `rotate(${rotation}deg)` }}
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
  </svg>
);

const ControlButton: React.FC<ControlButtonProps> = ({
  direction,
  icon,
  isActive,
  onPress,
  onRelease,
  className = '',
}) => {
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      onPress(direction);
    },
    [direction, onPress]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      onRelease();
    },
    [onRelease]
  );

  return (
    <button
      className={`
        w-14 h-14 flex items-center justify-center
        transition-all duration-150 select-none border
        ${isActive 
          ? 'bg-primary/30 text-primary border-primary glow-green scale-95' 
          : 'bg-surface-elevated/80 text-text-secondary border-primary/30 hover:border-primary/60 hover:text-primary'
        }
        ${className}
      `}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      aria-label={direction}
    >
      {icon}
    </button>
  );
};

export const ControlPanel: React.FC = () => {
  const { activeKeys, addLog, pulseSignal } = useAppStore();

  const handlePress = useCallback((direction: Direction) => {
    esp32Service.move(direction);
    pulseSignal();
    addLog({
      type: 'command',
      message: `CMD: ${direction.toUpperCase()}`,
      details: 'Motor engaged'
    });
  }, [addLog, pulseSignal]);

  const handleRelease = useCallback(() => {
    esp32Service.stop();
  }, []);

  const handleStop = useCallback(() => {
    esp32Service.stop();
    pulseSignal();
    addLog({
      type: 'command',
      message: 'CMD: STOP',
      details: 'All motors halted'
    });
  }, [addLog, pulseSignal]);

  const isKeyActive = (keys: string[]) => {
    return keys.some((key) => activeKeys.includes(key));
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-col items-center gap-1">
        <ControlButton
          direction="forward"
          icon={<ArrowIcon rotation={0} />}
          isActive={isKeyActive(['W', 'ARROWUP'])}
          onPress={handlePress}
          onRelease={handleRelease}
        />
        
        <div className="flex items-center gap-1">
          <ControlButton
            direction="left"
            icon={<ArrowIcon rotation={-90} />}
            isActive={isKeyActive(['A', 'ARROWLEFT'])}
            onPress={handlePress}
            onRelease={handleRelease}
          />
          
          <button
            className="w-14 h-14 flex items-center justify-center bg-warning/10 hover:bg-warning/20 text-warning/70 hover:text-warning border border-warning/30 hover:border-warning/50 transition-all active:scale-95"
            onClick={handleStop}
            aria-label="Stop"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="6" width="12" height="12" />
            </svg>
          </button>
          
          <ControlButton
            direction="right"
            icon={<ArrowIcon rotation={90} />}
            isActive={isKeyActive(['D', 'ARROWRIGHT'])}
            onPress={handlePress}
            onRelease={handleRelease}
          />
        </div>
        
        <ControlButton
          direction="backward"
          icon={<ArrowIcon rotation={180} />}
          isActive={isKeyActive(['S', 'ARROWDOWN'])}
          onPress={handlePress}
          onRelease={handleRelease}
        />
      </div>
      
      <div className="flex items-center gap-2 mt-3 text-text-muted text-[10px] uppercase tracking-wider">
        <span className="text-primary/60">W A S D</span>
        <span className="text-text-muted/40">|</span>
        <span className="text-primary/60">Arrows</span>
      </div>
    </div>
  );
};

export default ControlPanel;
