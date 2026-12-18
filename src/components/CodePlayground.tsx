// src/components/CodePlayground.jsx: JS compiler + live signal & waveform stage (#3abf00 theme)
import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useFps } from './PerfMonitor';

const ACCENT = '#3abf00';
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const glass = 'rounded-xl border bg-gray-950/70 backdrop-blur shadow-[0_0_24px_rgba(58,191,0,0.12)]';
const glassBorder = { borderColor: 'rgba(58,191,0,0.35)' };

const INITIAL_CODE = `// Write JavaScript and press Run (Ctrl/Cmd + Enter)
const values = [1, 2, 3, 5, 8, 13];
console.log('Values:', values);
emit(values);
`;

const COMPLETIONS = [
  { label: 'console.log', insert: 'console.log()', detail: 'Print values to the console pane' },
  { label: 'emit', insert: 'emit([1, 2, 3])', detail: 'Plot numbers or array onto the waveform stage' },
  { label: 'pulse', insert: "pulse('tick', 65)", detail: 'Trigger a node wave (label, intensity 0-100)' },
  { label: 'sleep', insert: 'await sleep(250)', detail: 'Pause async execution for ms' },
  { label: 'Array.from', insert: 'Array.from({ length: 8 }, (_, i) => i)', detail: 'Create a mapped array' },
  { label: 'JSON.stringify', insert: 'JSON.stringify(data, null, 2)', detail: 'Format an object as JSON' },
];

const TOKEN =
  /(\/\/[^\n]*)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|\b(const|let|var|await|async|function|return|for|of|in|if|else|new|true|false|null)\b|\b(console|emit|pulse|sleep|Math|JSON|Array|Object|Set|Map|Promise)\b|\b(\d+(?:\.\d+)?)\b/g;
const TOKEN_COLORS = [null, '#6b7280', '#a3e635', '#86efac', ACCENT, '#fbbf24'];

function highlight(src) {
  const out = [];
  let last = 0;
  for (const m of src.matchAll(TOKEN)) {
    if (m.index > last) out.push(src.slice(last, m.index));
    const g = m.findIndex((v, i) => i > 0 && v !== undefined);
    out.push(
      <span key={m.index} style={{ color: TOKEN_COLORS[g], fontWeight: g === 4 ? 700 : 400 }}>
        {m[0]}
      </span>
    );
    last = m.index + m[0].length;
  }
  out.push(src.slice(last) + '\n');
  return out;
}

const fmt = (a) =>
  typeof a === 'string'
    ? a
    : a instanceof Error
      ? a.message
      : (() => {
          try {
            return JSON.stringify(a, null, 2);
          } catch {
            return String(a);
          }
        })();

function SignalStage({ signal, onCanvasTap }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5, active: false });
  const signalRef = useRef(signal);

  useEffect(() => {
    signalRef.current = signal;
  }, [signal]);

  useEffect(() => {
    let rafId;
    let t = 0;

    const render = () => {
      rafId = requestAnimationFrame(render);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      t += 0.03;
      const cur = signalRef.current;
      const ampScale = Math.min(1.6, Math.max(0.35, (cur.intensity || 50) / 55));

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, rect.width, rect.height);

      ctx.strokeStyle = 'rgba(58, 191, 0, 0.08)';
      ctx.lineWidth = 1;
      const step = 28;
      for (let gx = step; gx < rect.width; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, rect.height);
        ctx.stroke();
      }
      for (let gy = step; gy < rect.height; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(rect.width, gy);
        ctx.stroke();
      }

      const midY = rect.height * 0.52;
      const series = Array.isArray(cur.series) && cur.series.length > 0 ? cur.series : null;

      ctx.beginPath();
      const points = 96;
      for (let i = 0; i <= points; i++) {
        const ratio = i / points;
        const x = ratio * rect.width;
        let yOffset = 0;

        if (series) {
          const idx = Math.min(series.length - 1, Math.floor(ratio * series.length));
          const val = Number(series[idx]) || 0;
          yOffset = -Math.max(-1, Math.min(1, val)) * (rect.height * 0.28);
        } else {
          yOffset =
            Math.sin(ratio * Math.PI * 4 + t * 2.2) * 24 * ampScale +
            Math.cos(ratio * Math.PI * 9 - t * 1.4) * 9 * ampScale;
        }

        if (pointerRef.current.active) {
          const px = pointerRef.current.x * rect.width;
          const dist = Math.abs(x - px);
          if (dist < 70) {
            yOffset += Math.sin((1 - dist / 70) * Math.PI) * -18;
          }
        }

        const y = midY + yOffset;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2.2;
      ctx.shadowColor = ACCENT;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const nodeCount = 6;
      const cx = rect.width * 0.5;
      const radius = Math.min(rect.width, rect.height) * 0.26;
      for (let n = 0; n < nodeCount; n++) {
        const angle = t * 0.85 + (n * Math.PI * 2) / nodeCount;
        const nx = cx + Math.cos(angle) * radius * 1.35;
        const ny = midY + Math.sin(angle) * radius * 0.55;

        ctx.beginPath();
        ctx.arc(nx, ny, n === cur.tick % nodeCount ? 5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = n === cur.tick % nodeCount ? '#b8ff94' : ACCENT;
        ctx.fill();
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pointerRef.current = {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
      active: true,
    };
  };

  return (
    <div className="relative w-full h-full flex flex-col justify-between p-4 pt-9 select-none">
      <div className="flex items-center justify-between text-[11px] font-mono text-gray-400 z-10">
        <span className="truncate" style={{ color: ACCENT }}>
          SIGNAL // {signal.label || 'IDLE'}
        </span>
        <span>AMP {signal.intensity}%</span>
      </div>

      <canvas
        ref={canvasRef}
        onMouseMove={handleMove}
        onMouseLeave={() => {
          pointerRef.current.active = false;
        }}
        onClick={onCanvasTap}
        className="w-full flex-1 my-1 rounded-lg cursor-crosshair"
        aria-label="Interactive JS waveform and node visualizer"
      />

      <div className="flex items-center justify-between text-[10px] font-mono text-gray-500 z-10">
        <span>CLICK CANVAS TO PULSE</span>
        <span>TICKS: {signal.tick}</span>
      </div>
    </div>
  );
}

function CodePlayground() {
  const fps = useFps();
  const [code, setCode] = useState(INITIAL_CODE);
  const [logs, setLogs] = useState([]);
  const [signal, setSignal] = useState({ label: 'READY', intensity: 55, tick: 0, series: null });
  const [metrics, setMetrics] = useState({ elapsed: 0, logs: 0 });
  const [running, setRunning] = useState(false);
  const [sugg, setSugg] = useState(null);
  const [status, setStatus] = useState('');
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('rn-playground-saved') || '[]');
    } catch {
      return [];
    }
  });

  const taRef = useRef(null);
  const uid = useRef(0);
  const sectionRef = useRef(null);

  useEffect(() => {
    if (!window.location.hash.startsWith('#code=')) return;
    try {
      setCode(decodeURIComponent(escape(atob(decodeURIComponent(window.location.hash.slice(6))))));
      sectionRef.current?.scrollIntoView();
    } catch {
      /* ignore malformed hash */
    }
  }, []);

  const flash = (m) => {
    setStatus(m);
    setTimeout(() => setStatus(''), 2000);
  };

  const pushLog = (kind, args) => {
    const id = (uid.current += 1);
    setLogs((prev) => [...prev, { id, kind, text: args.map(fmt).join(' ') }]);
  };

  const triggerPulse = (label = 'MANUAL_PULSE', intensity = 75) => {
    const clamped = Math.max(10, Math.min(100, Number(intensity) || 60));
    setSignal((prev) => ({
      ...prev,
      label: String(label),
      intensity: clamped,
      tick: prev.tick + 1,
    }));
  };

  const run = async () => {
    if (running) return;
    setRunning(true);
    setLogs([]);
    const t0 = performance.now();
    let count = 0;

    const cons = {
      log: (...a) => {
        count += 1;
        pushLog('log', a);
      },
      info: (...a) => {
        count += 1;
        pushLog('log', a);
      },
      warn: (...a) => {
        count += 1;
        pushLog('warn', a);
      },
      error: (...a) => {
        count += 1;
        pushLog('error', a);
      },
      clear: () => setLogs([]),
    };

    const emit = (val) => {
      if (Array.isArray(val)) {
        const nums = val.map((x) => Number(x)).filter((x) => !Number.isNaN(x));
        const maxAbs = Math.max(1, ...nums.map((x) => Math.abs(x)));
        const norm = nums.map((x) => x / maxAbs);
        setSignal((prev) => ({
          label: `ARRAY[${nums.length}]`,
          intensity: Math.min(100, Math.round(maxAbs * 20) || 65),
          tick: prev.tick + 1,
          series: norm,
        }));
      } else {
        const num = Number(val);
        setSignal((prev) => ({
          label: `VAL=${String(val)}`,
          intensity: Number.isNaN(num) ? 65 : Math.max(15, Math.min(100, Math.abs(num) % 100 || 50)),
          tick: prev.tick + 1,
          series: null,
        }));
      }
    };

    const pulse = (label, intensity = 75) => triggerPulse(label, intensity);

    try {
      const fn = new AsyncFunction('console', 'emit', 'pulse', 'sleep', `"use strict";\n${code}`);
      await fn(cons, emit, pulse, sleep);
    } catch (err) {
      count += 1;
      pushLog('error', [err && err.message ? err.message : String(err)]);
    } finally {
      setMetrics({ elapsed: performance.now() - t0, logs: count });
      setRunning(false);
    }
  };

  const updateSugg = (value, pos) => {
    const word = (value.slice(0, pos).match(/[\w.]+$/) || [''])[0];
    if (word.length < 2) return setSugg(null);
    const items = COMPLETIONS.filter(
      (c) =>
        c.label.toLowerCase().startsWith(word.toLowerCase()) &&
        c.label.toLowerCase() !== word.toLowerCase()
    );
    setSugg(items.length ? { items, idx: 0, word } : null);
  };

  const accept = () => {
    const ta = taRef.current;
    if (!ta || !sugg) return;
    const pos = ta.selectionStart;
    const item = sugg.items[sugg.idx];
    const next = code.slice(0, pos - sugg.word.length) + item.insert + code.slice(pos);
    const caret = pos - sugg.word.length + item.insert.length;
    setCode(next);
    setSugg(null);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(caret, caret);
    });
  };

  const onKeyDown = (e) => {
    if (sugg) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        return setSugg((s) => ({ ...s, idx: (s.idx + 1) % s.items.length }));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        return setSugg((s) => ({ ...s, idx: (s.idx - 1 + s.items.length) % s.items.length }));
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        return accept();
      }
      if (e.key === 'Escape') return setSugg(null);
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      return run();
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const s = e.target.selectionStart;
      setCode(code.slice(0, s) + '  ' + code.slice(e.target.selectionEnd));
      requestAnimationFrame(() => {
        e.target.selectionStart = e.target.selectionEnd = s + 2;
      });
    }
  };

  const save = () => {
    const next = [...saved, { name: `Saved #${saved.length + 1}`, code }];
    setSaved(next);
    try {
      localStorage.setItem('rn-playground-saved', JSON.stringify(next));
      flash('Snippet saved in this browser');
    } catch {
      flash('Could not save');
    }
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}#code=${encodeURIComponent(
      btoa(unescape(encodeURIComponent(code)))
    )}`;
    try {
      await navigator.clipboard.writeText(url);
      flash('Share link copied');
    } catch {
      flash('Copy failed');
    }
  };

  const lines = code.split('\n');
  const btn = 'px-3 py-2 rounded-lg text-xs font-semibold border border-gray-700 text-gray-200 hover:bg-gray-800';

  return (
    <section id="code-playground" ref={sectionRef} className="relative min-h-screen py-20 px-4 sm:px-8 text-white">
      <div className="mx-auto max-w-7xl">
        <p className="font-mono text-xs sm:text-sm tracking-wide mb-4" style={{ color: ACCENT }}>
          // JAVASCRIPT PLAYGROUND: SANDBOX &amp; WAVEFORM SYNTH
        </p>

        <div className={`${glass} p-3 mb-4 flex flex-wrap items-center gap-3`} style={glassBorder}>
          <motion.button
            type="button"
            onClick={run}
            disabled={running}
            whileHover={{ boxShadow: `0 0 24px ${ACCENT}99` }}
            whileTap={{ scale: 0.97 }}
            className="px-4 py-2 rounded-lg text-xs font-bold text-black disabled:opacity-60"
            style={{ background: ACCENT }}
          >
            {running ? 'RUNNING...' : 'RUN JAVASCRIPT'}
          </motion.button>

          <button type="button" onClick={() => setLogs([])} className={btn}>
            CLEAR LOGS
          </button>
          <button type="button" onClick={save} className={btn}>
            SAVE SNIPPET
          </button>
          <button type="button" onClick={share} className={btn} title="Copies a link that contains your code">
            SHARE LINK
          </button>
          {status && (
            <span className="text-xs" style={{ color: ACCENT }}>
              {status}
            </span>
          )}

          <div className="ml-auto flex items-center gap-4 text-[11px] font-mono text-gray-400">
            <span>
              FPS <b style={{ color: ACCENT }}>{fps}</b>
            </span>
            <span>
              TIME <b style={{ color: ACCENT }}>{metrics.elapsed.toFixed(1)}ms</b>
            </span>
            <span>
              LOGS <b style={{ color: ACCENT }}>{metrics.logs}</b>
            </span>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          <div className={`${glass} h-[560px] flex flex-col relative overflow-hidden`} style={glassBorder}>
            <div className="px-4 py-2 border-b border-gray-800 text-[11px] font-mono text-gray-500 flex justify-between">
              <span>script.js</span>
              <span>Ctrl/Cmd + Enter to run</span>
            </div>
            <div className="flex-1 overflow-auto font-mono text-[13px] leading-6">
              <div className="flex min-w-full w-max min-h-full">
                <div className="sticky left-0 z-10 shrink-0 w-11 text-right pr-2 py-3 select-none text-gray-600 bg-gray-950 border-r border-gray-800">
                  {lines.map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                </div>
                <div className="relative flex-1 min-w-[320px]">
                  <pre
                    aria-hidden="true"
                    className="m-0 py-3 px-3 pointer-events-none whitespace-pre font-mono text-[13px] leading-6 text-gray-200"
                  >
                    {highlight(code)}
                  </pre>
                  <textarea
                    ref={taRef}
                    value={code}
                    spellCheck={false}
                    wrap="off"
                    maxLength={4000}
                    aria-label="JavaScript code editor"
                    onChange={(e) => {
                      setCode(e.target.value);
                      updateSugg(e.target.value, e.target.selectionStart);
                    }}
                    onKeyDown={onKeyDown}
                    onClick={() => setSugg(null)}
                    className="absolute inset-0 w-full h-full py-3 px-3 bg-transparent text-transparent caret-[#3abf00] resize-none outline-none whitespace-pre overflow-hidden font-mono text-[13px] leading-6 selection:bg-white/20"
                  />
                </div>
              </div>
            </div>
            {sugg && (
              <div
                className="absolute bottom-3 left-14 z-20 w-72 rounded-lg border bg-gray-900 shadow-xl text-xs font-mono overflow-hidden"
                style={glassBorder}
              >
                {sugg.items.map((c, i) => (
                  <div
                    key={c.label}
                    className="px-3 py-1.5"
                    style={i === sugg.idx ? { background: 'rgba(58,191,0,0.18)' } : {}}
                  >
                    <div style={{ color: ACCENT }}>{c.label}</div>
                    {i === sugg.idx && <div className="text-gray-400 text-[11px]">{c.detail}</div>}
                  </div>
                ))}
                <div className="px-3 py-1 text-[10px] text-gray-600 border-t border-gray-800">
                  Tab to insert, Esc to close
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <div className={`${glass} h-[262px] flex flex-col min-h-0 overflow-hidden`} style={glassBorder}>
              <div className="px-3 py-2 text-[11px] font-mono text-gray-500 border-b border-gray-800 flex justify-between">
                <span>CONSOLE OUTPUT</span>
                <span>{logs.length} entries</span>
              </div>
              <div className="flex-1 overflow-auto p-3 text-xs font-mono space-y-1">
                {logs.length === 0 && (
                  <p className="text-gray-600">Run JavaScript to see console.log output or runtime errors.</p>
                )}
                {logs.map((o) => (
                  <pre
                    key={o.id}
                    className="whitespace-pre-wrap"
                    style={{
                      color: o.kind === 'error' ? '#f87171' : o.kind === 'warn' ? '#fbbf24' : '#d1d5db',
                    }}
                  >
                    {o.text}
                  </pre>
                ))}
              </div>
            </div>

            <div className={`${glass} h-[282px] relative overflow-hidden`} style={glassBorder}>
              <span className="absolute top-2 left-3 text-[11px] font-mono text-gray-500 z-10">
                WAVEFORM &amp; NODE STAGE
              </span>
              <SignalStage signal={signal} onCanvasTap={() => triggerPulse('CANVAS_TAP', 80)} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default CodePlayground;
