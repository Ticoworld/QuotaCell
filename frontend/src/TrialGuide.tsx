import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export type TrialGuideStep = { id: string; title: string; instructions: string; observe: string[] };
export type TrialGuideData = { returnUrl: string; steps: TrialGuideStep[] };

export function isTrialGuideData(value: unknown, expectedOrigin: string): value is TrialGuideData {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<TrialGuideData>;
  if (Object.keys(value).sort().join(',') !== 'returnUrl,steps') return false;
  if (typeof candidate.returnUrl !== 'string' || !Array.isArray(candidate.steps) || candidate.steps.length < 1 || candidate.steps.length > 12) return false;
  try {
    const returnUrl = new URL(candidate.returnUrl, expectedOrigin);
    if (returnUrl.origin !== expectedOrigin || returnUrl.search || returnUrl.hash || returnUrl.username || returnUrl.password || !/^\/trials\/rooms\/[^/]+\/sessions\/[^/]+$/.test(returnUrl.pathname)) return false;
  } catch { return false; }
  const ids = new Set<string>();
  return candidate.steps.every((step) => {
    if (!step || Object.keys(step).sort().join(',') !== 'id,instructions,observe,title' || typeof step.id !== 'string' || step.id.length > 80 || ids.has(step.id) ||
      typeof step.title !== 'string' || step.title.length > 160 || typeof step.instructions !== 'string' || step.instructions.length > 2400 ||
      !Array.isArray(step.observe) || step.observe.length > 12 || !step.observe.every((item) => typeof item === 'string' && item.length <= 300)) return false;
    ids.add(step.id);
    return true;
  });
}

export function TrialGuide({ guide }: { guide: TrialGuideData }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(true);
  const returnToTrycove = () => {
    try {
      if (window.opener && !window.opener.closed) {
        window.opener.location.assign(guide.returnUrl);
        try { window.opener.focus(); } catch { /* Navigation is sufficient when focus is restricted. */ }
        return;
      }
    } catch { /* Fall back to this tab when the opener is unavailable. */ }
    window.location.assign(guide.returnUrl);
  };
  const step = guide.steps[index];
  if (!step) return null;

  return <aside className={`trial-guide ${open ? '' : 'is-collapsed'}`} aria-label={t('trialGuideTitle')}>
    <div className="trial-guide-heading">
      <div><span className="trial-guide-kicker">{t('trialGuideTitle')}</span><strong>{t('trialGuideProgress', { current: index + 1, total: guide.steps.length })}</strong></div>
      <button type="button" className="trial-guide-collapse" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? t('trialGuideMinimize') : t('trialGuideShow')}</button>
    </div>
    {open && <div className="trial-guide-body">
      <div className="trial-guide-step"><h2>{step.title}</h2><p>{step.instructions}</p></div>
      {step.observe.length > 0 && <details className="trial-guide-help"><summary>{t('trialGuideHelp')}</summary><ul>{step.observe.map((item, itemIndex) => <li key={`${step.id}-${itemIndex}`}>{item}</li>)}</ul><button type="button" className="trial-guide-text-action" onClick={returnToTrycove}>{t('trialGuideBlocker')}</button></details>}
      <div className="trial-guide-actions">
        <button type="button" className="trial-guide-previous" disabled={index === 0} onClick={() => setIndex(index - 1)}>{t('trialGuidePrevious')}</button>
        {index < guide.steps.length - 1 ? <button type="button" className="trial-guide-next" onClick={() => setIndex(index + 1)}>{t('trialGuideNext')}</button> : <span className="trial-guide-end">{t('trialGuideLast')}</span>}
        <button type="button" className="trial-guide-return" onClick={returnToTrycove}>{t('trialGuideReturn')}</button>
      </div>
      <p className="trial-guide-note">{t('trialGuideOutcomeNote')}</p>
    </div>}
  </aside>;
}
