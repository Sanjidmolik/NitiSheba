import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Play, Rewind } from 'lucide-react';
import { useScrollScrub } from '../../lib/scrollScrub';
import type { Language } from '../../types';

/**
 * SCROLL-TRIGGERED TIME REVERSAL
 * Every effect here is driven by scroll position (--p), not by time, so scrolling
 * down plays it forward and scrolling up plays the exact same frames backward.
 */

interface ScrubRevealProps {
  children: ReactNode;
  className?: string;
  /** 'rise' fades/slides in; 'develop' wipes the content open left-to-right. */
  variant?: 'rise' | 'develop';
}

export function ScrubReveal({ children, className = '', variant = 'rise' }: ScrubRevealProps) {
  const ref = useScrollScrub<HTMLDivElement>('enter');
  return (
    <div ref={ref} className={`scrub-reveal ${variant === 'develop' ? 'scrub-reveal--develop' : ''} ${className}`}>
      {children}
    </div>
  );
}

interface Step {
  num: string;
  title: string;
  body: string;
}

interface TimeReversalStepsProps {
  steps: Step[];
  lang: Language;
}

const STEP_GAP = 0.22;
const STEP_START = 0.04;

export function TimeReversalSteps({ steps, lang }: TimeReversalStepsProps) {
  const [stage, setStage] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const stageRef = useRef<HTMLDivElement>(null);

  const ref = useScrollScrub<HTMLDivElement>('pin', {
    stageRef,
    stickyTop: 96,
    onProgress: (p, dir) => {
      const active = steps.reduce((n, _s, i) => (p >= STEP_START + i * STEP_GAP ? n + 1 : n), 0);
      setStage(active);
      if (p > 0 && p < 1) setDirection(dir);
    },
  });

  const bn = lang === 'bn';
  const pad = (n: number) => String(n).padStart(2, '0');
  const rewinding = direction === -1;

  return (
    <div ref={ref} className="scrub-pin">
      <div ref={stageRef} className="scrub-pin__stage space-y-5">
        <div className="flex items-center justify-between gap-4" aria-hidden="true">
          <span className="font-mono-tabular text-xs font-semibold text-slate-700">
            {pad(stage)} / {pad(steps.length)}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors duration-300 ${
              rewinding ? 'text-amber-700' : 'text-[#0F4C3A]'
            }`}
          >
            {rewinding ? <Rewind className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {rewinding ? (bn ? 'পেছনে ফিরছে' : 'Rewinding') : bn ? 'সামনে এগোচ্ছে' : 'Recording forward'}
          </span>
        </div>

        <div className="scrub-rail" aria-hidden="true">
          <div className="scrub-rail__fill" />
        </div>

        <div className="paradox-group grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, i) => (
            <div
              key={step.num}
              className="scrub-step"
              style={{ '--s': (STEP_START + i * STEP_GAP).toFixed(2) } as CSSProperties}
            >
              <div className="paradox-invert h-full p-6 rounded-xl border border-[#E5E2DC] bg-[#FAF9F6] space-y-3">
                <div className="pi-title font-mono-tabular text-xl font-bold text-[#0F4C3A]">{step.num}</div>
                <h3 className="pi-title text-base font-bold text-slate-900">{step.title}</h3>
                <p className="pi-body text-sm text-slate-600 leading-relaxed">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
