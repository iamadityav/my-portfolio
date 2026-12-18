// src/components/Projects.jsx: sticky scroll-scrubbed springboard + RN/hacker architecture inspector
import { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { Cloud, Shield, Mic, Zap, Globe, ExternalLink, Github, Terminal, Cpu } from 'lucide-react';
import { projects } from '../data';
import { useFps } from './PerfMonitor';
import SnakeBackground from './SnakeBackground';

const ACCENT = '#3abf00';
const icons = { cloud: Cloud, shield: Shield, mic: Mic, zap: Zap, globe: Globe };
const glass = 'rounded-2xl border bg-gray-950/75 backdrop-blur-md shadow-[0_0_30px_rgba(58,191,0,0.12)]';
const edge = { borderColor: 'rgba(58,191,0,0.32)' };

function Projects() {
  const sectionRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [activeId, setActiveId] = useState(projects[0].id);
  const [manualPick, setManualPick] = useState(false);
  const [ping, setPing] = useState({ id: '', n: 0 });
  const fps = useFps();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  const stageScale = useTransform(scrollYProgress, [0, 0.78, 1], [0.98, 1, reducedMotion ? 1 : 0.92]);
  const stageOpacity = useTransform(scrollYProgress, [0, 0.12, 0.85, 1], [0.85, 1, 1, 0.35]);
  const progressBarScale = useTransform(scrollYProgress, [0, 1], [0.05, 1]);

  useEffect(() => {
    if (manualPick || !projects?.length) return;
    return scrollYProgress.on('change', (v) => {
      const idx = Math.min(
        projects.length - 1,
        Math.max(0, Math.floor((v / 0.82) * projects.length))
      );
      const next = projects[idx];
      if (next && next.id !== activeId) {
        setActiveId(next.id);
      }
    });
  }, [scrollYProgress, activeId, manualPick]);

  const project = projects.find((p) => p.id === activeId) || projects[0];

  const select = (id) => {
    setManualPick(true);
    setActiveId(id);
    setPing((p) => ({ id, n: p.n + 1 }));
    navigator.vibrate?.(8);
  };

  const badgeOf = (p) => (p.id === 'portfolio' ? `${fps} FPS` : p.badge);
  const act = 'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-shadow';

  return (
    <section
      id="projects"
      ref={sectionRef}
      className="relative min-h-[220vh] bg-black text-white overflow-x-clip selection:bg-[#3abf00] selection:text-black"
    >
      <div className="sticky top-0 min-h-[560px] h-screen w-full overflow-hidden flex flex-col justify-center py-10 px-4 sm:px-8">
        <SnakeBackground />

        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[580px] h-[580px] rounded-full blur-[150px] pointer-events-none opacity-20"
          aria-hidden="true"
          style={{ background: `radial-gradient(circle, ${ACCENT} 0%, transparent 70%)` }}
        />

        <div className="hidden sm:block absolute right-5 top-1/2 -translate-y-1/2 h-44 w-[2px] bg-gray-800 z-30">
          <motion.div
            style={{ scaleY: progressBarScale, background: ACCENT, transformOrigin: 'top' }}
            className="w-full h-full"
          />
        </div>

        <motion.div
          style={{ scale: stageScale, opacity: stageOpacity }}
          className="relative z-10 mx-auto max-w-4xl w-full"
        >
          <p className="font-mono text-xs sm:text-sm tracking-wide mb-1.5 text-center" style={{ color: ACCENT }}>
            // CASE STUDIES &amp; NATIVE BUILDS
          </p>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-center mb-1.5" style={{ color: ACCENT }}>
            Selected Work
          </h2>
          <p className="text-gray-400 text-xs sm:text-sm text-center mb-6 font-mono">
            Scroll to scrub builds or tap a module — continues into the next section below.
          </p>

          <div className="flex flex-wrap justify-center gap-x-5 gap-y-4 mb-6">
            {projects.map((p) => {
              const Icon = icons[p.icon] || Terminal;
              const isActive = p.id === activeId;
              return (
                <div key={p.id} className="flex flex-col items-center gap-1.5 w-20 sm:w-24">
                  <span
                    className="text-[9px] font-mono px-2 py-0.5 rounded-full border whitespace-nowrap"
                    style={{
                      borderColor: isActive ? ACCENT : '#374151',
                      color: isActive ? ACCENT : '#9ca3af',
                      background: isActive ? 'rgba(58,191,0,0.08)' : 'rgba(0,0,0,0.5)',
                    }}
                  >
                    {badgeOf(p)}
                  </span>
                  <motion.button
                    type="button"
                    onClick={() => select(p.id)}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                    aria-label={`Open ${p.name}`}
                    aria-pressed={isActive}
                    className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-[1.3rem] border bg-gradient-to-b from-gray-800/80 to-gray-950/90 backdrop-blur flex items-center justify-center overflow-hidden"
                    style={{
                      borderColor: isActive ? ACCENT : 'rgba(255,255,255,0.12)',
                      color: ACCENT,
                      boxShadow: isActive ? `0 0 24px ${ACCENT}66` : '0 8px 20px rgba(0,0,0,0.5)',
                    }}
                  >
                    <Icon size={28} />
                    {ping.id === p.id && (
                      <motion.span
                        key={ping.n}
                        className="absolute inset-0 m-auto w-10 h-10 rounded-full border-2 pointer-events-none"
                        style={{ borderColor: ACCENT }}
                        initial={{ scale: 0.3, opacity: 0.9 }}
                        animate={{ scale: 3, opacity: 0 }}
                        transition={{ duration: 0.6 }}
                      />
                    )}
                  </motion.button>
                  <span className="text-xs font-mono text-gray-300 truncate max-w-full">{p.name}</span>
                  <div className="h-1.5 flex justify-center">
                    {isActive && (
                      <motion.span
                        layoutId="app-dot"
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ background: ACCENT, boxShadow: `0 0 8px ${ACCENT}` }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={project.id}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              className={`${glass} p-5 sm:p-6 max-h-[52vh] overflow-y-auto`}
              style={edge}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-800/80 font-mono text-[11px] text-gray-500">
                <div className="flex items-center gap-2">
                  <Terminal size={13} style={{ color: ACCENT }} />
                  <span style={{ color: ACCENT }}>pkg://rn/{project.id}</span>
                  <span>•</span>
                  <span>{project.period}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Cpu size={12} style={{ color: ACCENT }} />
                  <span>HERMES / JSI</span>
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] text-gray-500">
                    {project.name} / {project.period}
                  </p>
                  <h3 className="font-display font-extrabold text-xl sm:text-3xl" style={{ color: ACCENT }}>
                    {project.headline}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-400 mt-1">{project.subtitle}</p>
                </div>
                <div className="rounded-xl border px-4 py-2.5 text-right bg-black/40" style={edge}>
                  <div className="font-display font-extrabold text-lg sm:text-xl" style={{ color: ACCENT }}>
                    {project.metric.value}
                  </div>
                  <div className="text-[11px] font-mono text-gray-400 max-w-[180px]">
                    {project.metric.label}
                  </div>
                </div>
              </div>

              <p className="font-mono text-[11px] tracking-wider text-gray-500 mt-4 mb-2">// WHAT I BUILT</p>
              <ul className="space-y-1.5 text-gray-300 font-mono text-xs sm:text-[13px]">
                {project.points.map((pt) => (
                  <li key={pt} className="flex gap-2 pl-2.5 border-l border-gray-800 hover:border-[#3abf00] transition-colors">
                    <span style={{ color: ACCENT }}>&gt;</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <p className="font-mono text-[11px] tracking-wider text-gray-500 mt-4 mb-2">// DEPENDENCIES &amp; STACK</p>
              <div className="flex flex-wrap gap-2">
                {project.stack.map((s) => (
                  <span
                    key={s}
                    className="text-xs font-mono px-2.5 py-1 rounded-md border"
                    style={{ borderColor: ACCENT, color: ACCENT, background: 'rgba(58,191,0,0.08)' }}
                  >
                    {s}
                  </span>
                ))}
              </div>

              {(project.store || project.repo) && (
                <div className="flex flex-wrap gap-3 mt-5">
                  {project.store && (
                    <motion.a
                      href={project.store}
                      target="_blank"
                      rel="noopener noreferrer"
                      whileHover={{ boxShadow: `0 0 24px ${ACCENT}aa` }}
                      className={`${act} font-mono text-xs text-black`}
                      style={{ background: ACCENT }}
                    >
                      <ExternalLink size={16} /> Open live build
                    </motion.a>
                  )}
                  {project.repo && (
                    <a
                      href={project.repo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${act} font-mono text-xs border border-gray-600 text-white hover:border-[#3abf00]`}
                    >
                      <Github size={16} /> Inspect source
                    </a>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

export default Projects;