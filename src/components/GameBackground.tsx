import { useCallback } from 'react';
import Pyreflies from './Pyreflies';

export type BgTheme = 'beach' | 'blitz' | 'temple' | 'moonflow';

interface Props {
  theme?: BgTheme;
  showPyreflies?: boolean;
  image?: string;
  /** Test-only hook: called once when this background image is ready. */
  onImageLoad?: () => void;
}

export default function GameBackground({ theme = 'beach', showPyreflies = true, image = './img/bg-beach.jpg', onImageLoad }: Props) {
  const imageRef = useCallback((node: HTMLImageElement | null) => {
    if (!node || !onImageLoad) return;
    if (node.complete && node.naturalWidth > 0) onImageLoad();
    else node.addEventListener('load', onImageLoad, { once: true });
  }, [onImageLoad]);
  if (theme === 'blitz') {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
        <img
          ref={imageRef}
          src={image}
          className="pix absolute inset-0 w-full h-full object-cover"
          style={{ filter: 'saturate(1.35) brightness(1.12)' }}
          alt=""
        />
        <div className="absolute inset-0 bg-gradient-to-b from-sky-200/25 via-cyan-100/10 to-sky-500/25" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full border border-white/40 shadow-[0_0_70px_rgba(125,220,255,0.35)]" />
        {showPyreflies && <Pyreflies count={24} colorScheme="tropical" speed={0.6} />}
      </div>
    );
  }

  if (theme === 'temple') {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
        <img
          ref={imageRef}
          src={image}
          className="pix absolute inset-0 w-full h-full object-cover"
          style={{ filter: 'saturate(1.15) brightness(1.08)' }}
          alt=""
        />
        <div className="absolute inset-0 bg-gradient-to-b from-amber-100/25 via-teal-100/10 to-sky-600/25" />
        <div className="absolute top-0 right-0 w-96 h-96 bg-yellow-100/25 rounded-full blur-3xl" />
        {showPyreflies && <Pyreflies count={26} colorScheme="tropical" speed={0.45} />}
      </div>
    );
  }

  if (theme === 'moonflow') {
    return (
      <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
        <img
          ref={imageRef}
          src={image}
          className="pix absolute inset-0 w-full h-full object-cover"
          style={{ filter: 'hue-rotate(18deg) saturate(1.25) brightness(1.1)' }}
          alt=""
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-cyan-100/10 to-teal-500/20" />
        <div className="absolute bottom-0 inset-x-0 h-36 bg-gradient-to-t from-white/25 to-transparent blur-md" />
        {showPyreflies && <Pyreflies count={26} colorScheme="tropical" speed={0.5} />}
      </div>
    );
  }

  // Sunny beach daytime for every other scene.
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
      <img
        ref={imageRef}
        src={image}
        className="pix absolute inset-0 w-full h-full object-cover"
        style={{ filter: 'saturate(1.25) brightness(1.08)' }}
        alt=""
      />
      <div className="absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-sky-700/25" />
      <div className="absolute top-0 right-0 w-80 h-80 bg-amber-100/25 rounded-full blur-3xl" />
      {showPyreflies && <Pyreflies count={22} colorScheme="tropical" speed={0.55} />}
    </div>
  );
}
