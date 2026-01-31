import { useState, useEffect, useRef } from 'react';

// Hook for multiple fields with staggered typewriter
export const useStaggeredTypewriter = (
  fields: { key: string; value: string }[],
  trigger: boolean,
  charSpeed: number = 25,
  fieldDelay: number = 100
) => {
  const [displayValues, setDisplayValues] = useState<Record<string, string>>({});
  const [activeField, setActiveField] = useState<number>(-1);
  const hasAnimatedRef = useRef(false);
  const previousTriggerRef = useRef(trigger);

  useEffect(() => {
    const shouldAnimate = trigger && !previousTriggerRef.current;
    previousTriggerRef.current = trigger;

    if (!trigger) {
      hasAnimatedRef.current = false;
      setDisplayValues({});
      setActiveField(-1);
      return;
    }

    if (hasAnimatedRef.current) {
      // Already animated - show all values
      const allValues: Record<string, string> = {};
      fields.forEach(f => { allValues[f.key] = f.value; });
      setDisplayValues(allValues);
      return;
    }

    if (shouldAnimate || !hasAnimatedRef.current) {
      hasAnimatedRef.current = true;
      setDisplayValues({});
      
      let fieldIndex = 0;
      let charIndex = 0;

      const typeNext = () => {
        if (fieldIndex >= fields.length) {
          setActiveField(-1);
          return;
        }

        setActiveField(fieldIndex);
        const field = fields[fieldIndex];

        if (charIndex < field.value.length) {
          setDisplayValues(prev => ({
            ...prev,
            [field.key]: field.value.slice(0, charIndex + 1)
          }));
          charIndex++;
          setTimeout(typeNext, charSpeed);
        } else {
          // Field complete, move to next
          fieldIndex++;
          charIndex = 0;
          setTimeout(typeNext, fieldDelay);
        }
      };

      typeNext();
    }
  }, [trigger, fields, charSpeed, fieldDelay]);

  return { displayValues, activeField };
};
