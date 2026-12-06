import { useEffect, useRef, useState } from 'react';
import { sound } from '../game/sound';
import { typewriterDelay } from '../utils/typewriter';

interface Props {
  text: string;
  className?: string;
}

/**
 * FFX-style dialogue reveal: characters appear one at a time with a soft
 * blip (every second character, like the classic text blip), a blinking
 * block cursor while typing, and a bouncing advance arrow once the line is
 * complete. Clicking the text completes it instantly — the standard JRPG
 * two-stage skip. Reduced-motion users get the full line immediately.
 */
export default function Typewriter({ text, className }: Props) {
  const [shown, setShown] = useState(text.length);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(text.length);
      return;
    }
    setShown(0);
    let index = 0;
    const step = () => {
      index += 1;
      setShown(index);
      if (index % 2 === 0) sound.cursor();
      if (index < text.length) {
        timer.current = window.setTimeout(step, typewriterDelay(text, index - 1));
      }
    };
    timer.current = window.setTimeout(step, typewriterDelay(text, 0));
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [text]);

  const complete = shown >= text.length;

  return (
    <span
      className={className}
      onClick={() => {
        if (!complete) {
          if (timer.current !== null) window.clearTimeout(timer.current);
          setShown(text.length);
        }
      }}
      title={complete ? undefined : 'Click to reveal the full line'}
    >
      {text.slice(0, shown)}
      {!complete && <span className="type-cursor" aria-hidden="true" />}
      {complete && <span className="advance-arrow" aria-hidden="true">▼</span>}
    </span>
  );
}
