import type { AppStatePayload } from '../../shared/types.js';
import genettaLogo from '@/assets/brand/genetta-2048.png';
import logotpp from '@/assets/brand/logotpp.png';

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

type SettingsAboutTabProps = {
  t: TranslateFn;
  versions: AppStatePayload['versions'];
  widevineStatus: AppStatePayload['widevineStatus'];
  diagnosticsCopied: boolean;
  onCopyDiagnostics: () => void;
  onReplayIntro: () => void;
  onReplayTour: () => void;
};

const ABOUT_FEATURES = [
  { title: 'about.featHubTitle', body: 'about.featHubBody' },
  { title: 'about.featMultiViewTitle', body: 'about.featMultiViewBody' },
  { title: 'about.featFiltersTitle', body: 'about.featFiltersBody' },
  { title: 'about.featControlsTitle', body: 'about.featControlsBody' },
  { title: 'about.featPrivacyTitle', body: 'about.featPrivacyBody' },
  { title: 'about.featEngineTitle', body: 'about.featEngineBody' },
];

export default function SettingsAboutTab({
  t,
  versions,
  widevineStatus,
  diagnosticsCopied,
  onCopyDiagnostics,
  onReplayIntro,
  onReplayTour,
}: SettingsAboutTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="brand-row">
        <img src={genettaLogo} alt="TPP Genetta" className="about-logo" />
        <div>
          <h3 style={{ margin: 0 }}>{t('app.name')}</h3>
          <p className="muted-text" style={{ marginTop: '4px' }}>
            {t('about.description')}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div>
          <h4 style={{ margin: '0 0 4px 0' }}>{t('about.whatIsTitle')}</h4>
          <p className="muted-text" style={{ margin: 0 }}>
            {t('about.whatIsBody')}
          </p>
        </div>

        <div className="about-features-grid">
          {ABOUT_FEATURES.map((feat) => (
            <div key={feat.title} className="about-feature-card">
              <h4>{t(feat.title)}</h4>
              <p className="muted-text">{t(feat.body)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="about-creator-card">
        <div className="brand-row">
          <img
            src={logotpp}
            alt="ThePuchadesProject"
            className="about-creator-logo"
          />
          <div className="about-creator-head">
            <h4 style={{ margin: 0 }}>{t('about.creatorTitle')}</h4>
            <span className="field-hint">
              José Luis Puchades Nova · {t('about.creatorRole')}
            </span>
          </div>
        </div>
        <p className="muted-text" style={{ margin: 0 }}>
          {t('about.creatorBio')}
        </p>
        <div className="row-inline">
          <button
            type="button"
            onClick={() => {
              void window.genetta.openExternalLink('github');
            }}
          >
            GitHub
          </button>
          <button
            type="button"
            onClick={() => {
              void window.genetta.openExternalLink('linkedin');
            }}
          >
            LinkedIn
          </button>
          <button
            type="button"
            onClick={() => {
              void window.genetta.openExternalLink('website');
            }}
          >
            thepuchadesproject.com
          </button>
        </div>
      </div>

      <dl className="about-grid">
        <dt>{t('about.version')}</dt>
        <dd>{versions.app}</dd>
        <dt>{t('about.engine')}</dt>
        <dd>
          Electron {versions.electron} / Chrome {versions.chrome}
        </dd>
        <dt>{t('about.widevine')}</dt>
        <dd>{widevineStatus.version ?? widevineStatus.state}</dd>
        <dt>{t('about.license')}</dt>
        <dd>GPL-3.0-or-later</dd>
        <dt>{t('about.author')}</dt>
        <dd>José Luis Puchades Nova · ThePuchadesProject</dd>
      </dl>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h4 style={{ margin: 0 }}>{t('about.feedbackTitle')}</h4>
        <div className="row-inline">
          <button
            type="button"
            className="primary"
            onClick={() => {
              void window.genetta.openIssuesPage();
            }}
          >
            {t('about.reportIssue')}
          </button>
          <button type="button" onClick={onCopyDiagnostics}>
            {diagnosticsCopied
              ? t('about.diagnosticsCopied')
              : t('about.copyDiagnostics')}
          </button>
          <button type="button" onClick={onReplayIntro}>
            {t('about.replayIntro')}
          </button>
          <button type="button" onClick={onReplayTour}>
            {t('about.replayTour')}
          </button>
          <button
            type="button"
            onClick={() => {
              void window.genetta.openExternalLink('releases');
            }}
          >
            {t('about.viewReleases')}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <p className="field-hint" style={{ margin: 0 }}>
          {t('about.networkNotice')}
        </p>
        <p className="field-hint" style={{ margin: 0 }}>
          {t('about.securityNote')}
        </p>
        <p className="field-hint" style={{ margin: 0 }}>
          {t('about.nonAffiliation')}
        </p>
      </div>
    </div>
  );
}
