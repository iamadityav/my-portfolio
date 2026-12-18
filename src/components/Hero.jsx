// src/components/Hero.jsx: export VoiceApp so TimeLine.tsx continues to resolve
import { useRef, useState, useEffect } from 'react';
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion,
  AnimatePresence,
} from 'framer-motion';
import { Mic, Terminal } from 'lucide-react';
import { profile } from '../data';
import { useFps } from './PerfMonitor';
import avatar from './avatar.png';
import SnakeBackground from './SnakeBackground';

const ACCENT = '#3abf00';
const ASCII_CHARS = ' .:-=+*#%@01';
const PHRASE = 'Remind me to ship the release build at 6 pm';

export function VoiceApp() {
  const [state, setState] = useState('idle');
  const [text, setText] = useState('');
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const record = () => {
    if (state !== 'idle') return;
    setText('');
    setState('rec');
    timers.current.push(
      setTimeout(() => {
        setState('typing');
        let i = 0;
        const tick = () => {
          i += 1;
          setText(PHRASE.slice(0, i));
          if (i < PHRASE.length) {
            timers.current.push(setTimeout(tick, 35));
          } else {
            setState('idle');
          }
        };
        tick();
      }, 2200)
    );
  };

  return (
    <div className="h-full flex flex-col pt-10 bg-gray-950 text-white">
      <div className="px-4 text-sm font-semibold" style={{ color: ACCENT }}>
        Voice Notes
      </div>
      <div className="flex-1 px-4 pt-4 text-sm text-gray-200">
        {text ? (
          <p>
            {text}
            {state === 'typing' && <span className="animate-pulse">|</span>}
          </p>
        ) : (
          <p className="text-gray-600">
            {state === 'rec' ? 'Listening...' : 'Tap the mic to dictate.'}
          </p>
        )}
      </div>
      <div className="flex items-end justify-center gap-1 h-10 mb-2">
        {Array.from({ length: 14 }).map((_, i) => (
          <motion.span
            key={i}
            className="w-1 rounded-full"
            style={{ background: ACCENT }}
            animate={{ height: state === 'rec' ? [6, 10 + ((i * 7) % 26), 6] : 4 }}
            transition={
              state === 'rec'
                ? { repeat: Infinity, duration: 0.6 + (i % 4) * 0.1 }
                : { duration: 0.2 }
            }
          />
        ))}
      </div>
      <div className="pb-8 flex justify-center">
        <motion.button
          onClick={record}
          whileTap={{ scale: 0.9 }}
          className="w-14 h-14 rounded-full flex items-center justify-center text-black"
          style={{ background: ACCENT }}
          aria-label="Record"
        >
          <Mic size={24} />
        </motion.button>
      </div>
    </div>
  );
}

const STICKERS = [
  { text: 'APP STORE', top: '20%', left: '14%', rot: -11, threshold: 0.24 },
  { text: 'PLAY STORE', top: '18%', right: '12%', rot: 9, threshold: 0.30 },
  { text: '30K+ MAU', top: '44%', left: '8%', rot: -7, threshold: 0.36 },
  { text: '-40% BUILD TIME', top: '46%', right: '8%', rot: 8, threshold: 0.42 },
  { text: 'TECH TITAN 2025', top: '67%', left: '14%', rot: -6, threshold: 0.48 },
  { text: 'RE.PACK', top: '66%', right: '16%', rot: 12, threshold: 0.54 },
  { text: 'ZUSTAND', top: '81%', left: '38%', rot: -4, threshold: 0.60 },
];

function AsciiPortrait({ progress, isHovered, reducedMotion }) {
  const canvasRef = useRef(null);
  const gridRef = useRef(null);
  const mouseRef = useRef({ x: -999, y: -999 });
  const offscreenRef = useRef(false);
  const progressRef = useRef(0);

  useEffect(() => {
    if (!progress) return;
    return progress.on('change', (v) => {
      progressRef.current = v;
    });
  }, [progress]);

  useEffect(() => {
    if (!avatar) return;
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (!w || !h) return;

      const cols = typeof window !== 'undefined' && window.innerWidth < 768 ? 54 : 84;
      const rows = Math.max(8, Math.round(cols * (h / w) * 0.56));

      const off = document.createElement('canvas');
      off.width = cols;
      off.height = rows;
      const ctx = off.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, cols, rows);
      const { data } = ctx.getImageData(0, 0, cols, rows);
      const cells = [];

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const idx = (y * cols + x) * 4;
          const lum =
            data[idx + 3] < 40
              ? 0
              : (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
          cells.push({ x, y, lum });
        }
      }
      gridRef.current = { cols, rows, cells };
    };
    img.onerror = () => {
      gridRef.current = null;
    };
    img.src = avatar;
  }, []);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        offscreenRef.current = !entry.isIntersecting;
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    let rafId;
    let frame = 0;
    let scanPhase = 0;

    const render = () => {
      rafId = requestAnimationFrame(render);
      if (offscreenRef.current || !gridRef.current || !canvasRef.current) return;

      frame += 1;
      if (!reducedMotion) {
        // Continuous automatic scan sweep; scroll gently speeds it up
        scanPhase = (scanPhase + 0.0085 + progressRef.current * 0.006) % 1;
      } else {
        scanPhase = 0.5;
      }

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const { cols, rows, cells } = gridRef.current;
      const cellW = rect.width / cols;
      const cellH = rect.height / rows;

      const scanRow = scanPhase * rows;
      const beamY = scanPhase * rect.height;

      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;
      const lensRadius = 75;
      const glitchRow =
        isHovered && !reducedMotion && frame % 5 === 0 ? Math.floor(Math.random() * rows) : -1;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let i = 0; i < cells.length; i++) {
        const { x, y, lum } = cells[i];
        if (lum < 0.06) continue;

        let px = (x + 0.5) * cellW;
        let py = (y + 0.5) * cellH;

        if (Math.abs(y - glitchRow) <= 1) {
          px += (Math.random() - 0.5) * 14;
        }

        let scale = 1;
        let boost = 0;
        if (!reducedMotion && mx > 0) {
          const dx = px - mx;
          const dy = py - my;
          const dist = Math.hypot(dx, dy);
          if (dist < lensRadius) {
            const factor = 1 - dist / lensRadius;
            scale = 1 + factor * 0.85;
            boost = factor * 0.45;
            px += (dx / (dist || 1)) * factor * 5;
            py += (dy / (dist || 1)) * factor * 5;
          }
        }

        const distRow = y - scanRow;
        const trail = distRow <= 0 && distRow > -14 ? (14 + distRow) / 14 : 0;
        const nearBeam = Math.abs(distRow) < 1.1;

        const charIdx = Math.min(
          ASCII_CHARS.length - 1,
          Math.floor((lum + boost + trail * 0.25) * (ASCII_CHARS.length - 1))
        );
        const ch = nearBeam ? '█' : ASCII_CHARS[charIdx];

        const alpha = nearBeam
          ? 1
          : Math.min(1, Math.max(0.22, lum * 0.95 + boost + trail * 0.35));

        ctx.font = `700 ${Math.max(7, cellH * 1.15 * scale)}px monospace`;
        ctx.fillStyle = nearBeam ? '#b8ff94' : `rgba(58, 191, 0, ${alpha.toFixed(2)})`;
        ctx.fillText(ch, px, py);
      }

      // Moving laser scan line + glow
      const grad = ctx.createLinearGradient(0, beamY - 16, 0, beamY + 16);
      grad.addColorStop(0, 'rgba(58, 191, 0, 0)');
      grad.addColorStop(0.5, 'rgba(58, 191, 0, 0.35)');
      grad.addColorStop(1, 'rgba(58, 191, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, beamY - 16, rect.width, 32);

      ctx.fillStyle = 'rgba(184, 255, 148, 0.85)';
      ctx.fillRect(0, beamY - 1, rect.width, 2);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let sy = 0; sy < rect.height; sy += 4) {
        ctx.fillRect(0, sy, rect.width, 1.5);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isHovered, reducedMotion]);

  const handleMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    mouseRef.current = { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <canvas
      ref={canvasRef}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        mouseRef.current = { x: -999, y: -999 };
      }}
      className="w-full h-full rounded-full cursor-crosshair select-none"
      aria-label="ASCII portrait of Aditya Verma"
    />
  );
}

function Hero() {
  const fps = useFps();
  const sectionRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [visibleStickers, setVisibleStickers] = useState([]);
  const [bootDone, setBootDone] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const stageScale = useTransform(scrollYProgress, [0, 0.78, 1], [1, 1, reducedMotion ? 1 : 0.85]);
  const stageOpacity = useTransform(scrollYProgress, [0, 0.84, 1], [1, 1, 0.25]);
  const rightLineScale = useTransform(scrollYProgress, [0, 1], [0.05, 1]);

  useEffect(() => {
    return scrollYProgress.on('change', (v) => {
      if (v > 0.05 && !bootDone) setBootDone(true);
      const nextStickers = STICKERS.filter((s) => v >= s.threshold).map((s) => s.text);
      setVisibleStickers((prev) => (prev.length === nextStickers.length ? prev : nextStickers));
    });
  }, [scrollYProgress, bootDone]);

  const badge = 'px-2.5 py-1 rounded-full border text-[11px] font-mono bg-black/60';

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative h-[240vh] bg-black text-white selection:bg-[#3abf00] selection:text-black"
      style={{ color: ACCENT }}
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-between px-6 lg:px-14 py-7">
        {SnakeBackground ? <SnakeBackground /> : null}

        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full blur-[150px] pointer-events-none opacity-25"
          style={{ background: `radial-gradient(circle, ${ACCENT} 0%, transparent 70%)` }}
        />

        <div
          className="pointer-events-none absolute inset-0 z-20"
          style={{ background: 'radial-gradient(circle at center, transparent 54%, rgba(0,0,0,0.78) 100%)' }}
        />
        <div
          className="pointer-events-none absolute inset-0 z-20 opacity-[0.045] mix-blend-overlay"
          style={{
            backgroundImage: 'repeating-radial-gradient(circle at 0 0, transparent 0, #3abf00 1px, transparent 2px)',
            backgroundSize: '4px 4px',
          }}
        />

        <div className="hidden sm:block absolute right-5 top-1/2 -translate-y-1/2 h-44 w-[1px] bg-gray-800 z-30">
          <motion.div
            style={{ scaleY: rightLineScale, background: ACCENT, transformOrigin: 'top' }}
            className="w-full h-full"
          />
        </div>

        <div className="relative z-30 flex items-start justify-between font-mono text-[11px] tracking-widest uppercase">
          <div>
            <p style={{ color: ACCENT }} className="font-bold">
              {profile?.name ?? 'ADITYA VERMA'}
            </p>
            <p className="text-gray-500">
              {profile?.role ?? 'React Native Engineer'} / {profile?.company ?? 'CloudHire AI'}
            </p>
          </div>
          <div className="text-right">
            <p className="text-gray-400">PORTFOLIO 2026</p>
            <p className="text-gray-600">SYS // ADITYA.EXE</p>
          </div>
        </div>

        <motion.div
          style={{ scale: stageScale, opacity: stageOpacity }}
          className="relative z-30 mx-auto max-w-4xl w-full flex flex-col items-center text-center my-auto"
        >
          <div className="flex flex-wrap justify-center gap-2 mb-3">
            <span className={badge} style={{ borderColor: ACCENT }}>
              <span className="animate-pulse">●</span> LIVE ON APP STORE
            </span>
            <span className={badge} style={{ borderColor: '#374151', color: '#d1d5db' }}>
              FPS: {fps}
            </span>
            <span className={badge} style={{ borderColor: '#374151', color: '#d1d5db' }}>
              OPEN FOR FREELANCE
            </span>
          </div>

          <div className="mb-3 flex items-center gap-2 font-mono text-xs text-gray-400">
            <Terminal size={13} style={{ color: ACCENT }} />
            <span>
              {bootDone
                ? '> aditya.exe [ONLINE — MOVE CURSOR TO INSPECT]'
                : '> booting aditya.exe...'}
            </span>
            <span className="animate-pulse" style={{ color: ACCENT }}>
              _
            </span>
          </div>

          <div
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className="relative w-[240px] h-[240px] sm:w-[310px] sm:h-[310px] rounded-full border border-gray-800/90 bg-gray-950/70 shadow-[0_0_80px_-15px_rgba(58,191,0,0.35)] p-2"
          >
            <AsciiPortrait
              progress={scrollYProgress}
              isHovered={hovered}
              reducedMotion={reducedMotion}
            />

            <AnimatePresence>
              {STICKERS.map((s) =>
                visibleStickers.includes(s.text) ? (
                  <motion.div
                    key={s.text}
                    initial={{ scale: 2.1, opacity: 0, rotate: s.rot * 2 }}
                    animate={{ scale: 1, opacity: 1, rotate: s.rot }}
                    exit={{ scale: 0.7, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                    style={{
                      top: s.top,
                      left: s.left,
                      right: s.right,
                      borderColor: ACCENT,
                      boxShadow: `0 6px 20px rgba(0,0,0,0.85), 0 0 12px ${ACCENT}40`,
                    }}
                    className="pointer-events-none absolute z-20 px-2.5 py-1 rounded-md bg-black/95 border text-[10px] sm:text-[11px] font-mono font-extrabold tracking-wider text-white whitespace-nowrap"
                  >
                    <span style={{ color: ACCENT }}>● </span>
                    {s.text}
                  </motion.div>
                ) : null
              )}
            </AnimatePresence>
          </div>

          <h1
            className="mt-5 font-display font-extrabold uppercase leading-[0.9] tracking-tight text-5xl sm:text-7xl"
            style={{ color: ACCENT, textShadow: `0 0 40px ${ACCENT}40` }}
          >
            ADITYA VERMA
          </h1>

          <p className="mt-3 max-w-lg text-xs sm:text-sm text-gray-400">
            I design, build and ship production React Native apps, from architecture to the App Store and Play Store. Open to freelance projects.
          </p>
        </motion.div>

        <div className="relative z-30 flex items-end justify-between font-mono text-[11px] tracking-widest uppercase">
          <div style={{ color: ACCENT }} className="font-bold">
            CODE / SHIP / SCALE
          </div>

          <div className="flex flex-col items-center gap-1.5 text-gray-500">
            <span>SCROLL</span>
            <motion.span
              animate={reducedMotion ? {} : { y: [0, 6, 0] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
              className="w-[1px] h-5 block"
              style={{ background: ACCENT }}
            />
          </div>

          <div className="text-gray-500 hidden sm:block">HERMES // JSI READY</div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
