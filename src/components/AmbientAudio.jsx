import { useEffect, useRef, useState } from 'react';
import {
  getFoglogAudioSettings,
  installFoglogAudioEvents,
  playFoglogAudioEvent,
  updateFoglogAudioSettings,
} from '../audio/audio-manager.js';

export default function AmbientAudio() {
  const [settings, setSettings] = useState({ masterEnabled: true, masterVolume: 0.35, hoverEnabled: true, interactionEnabled: true, ambienceEnabled: false });
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    setSettings(getFoglogAudioSettings());
    return installFoglogAudioEvents();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const isAudible = settings.masterEnabled && settings.masterVolume > 0;
  const update = (patch) => setSettings(updateFoglogAudioSettings(patch));
  const toggleMaster = (event) => {
    const enabled = !isAudible;
    update({ masterEnabled: enabled, ...(enabled && settings.masterVolume === 0 ? { masterVolume: 0.35 } : {}) });
    if (enabled) playFoglogAudioEvent('ui.toggle', event.nativeEvent);
  };
  const togglePanel = (event) => {
    setOpen((value) => !value);
    playFoglogAudioEvent('ui.toggle', event.nativeEvent);
  };
  const togglePreference = (key, event) => {
    update({ [key]: !settings[key] });
    playFoglogAudioEvent('ui.toggle', event.nativeEvent);
  };
  return <div className="sound-control" ref={rootRef}>
    <button
      className={`sound-toggle${isAudible ? ' is-on' : ''}`}
      type="button"
      onClick={toggleMaster}
      data-sound-control
      data-audio-silent
      aria-pressed={isAudible}
      aria-label={isAudible ? 'Tắt âm thanh giao diện' : 'Bật âm thanh giao diện'}
      title={isAudible ? 'Tắt âm thanh giao diện' : 'Bật âm thanh giao diện'}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4Z"/><path d="M16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12" className="sound-waves"/>{!isAudible && <path d="m17 9 5 6m0-6-5 6" className="sound-mute-mark"/>}</svg>
      <span className="sr-only">Âm thanh</span>
    </button>
    <button
      className="sound-settings-trigger"
      type="button"
      onClick={togglePanel}
      data-sound-control
      data-audio-silent
      aria-expanded={open}
      aria-controls="sound-settings-panel"
      aria-label="Cài đặt âm thanh"
      title="Cài đặt âm thanh"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/><circle cx="7" cy="5" r="1.8"/><circle cx="13" cy="10" r="1.8"/><circle cx="8" cy="15" r="1.8"/></svg>
    </button>
    {open && <section className="sound-settings-panel" id="sound-settings-panel" aria-label="Cài đặt âm thanh giao diện">
      <div className="sound-settings-heading"><span>ÂM THANH GIAO DIỆN</span><strong>{isAudible ? 'ON' : 'MUTED'}</strong></div>
      <label className="sound-volume-control">
        <span>Âm lượng chính</span>
        <input type="range" min="0" max="1" step="0.01" value={settings.masterVolume} onChange={(event) => update({ masterVolume: Number(event.target.value) })} aria-label="Âm lượng chính" />
        <output>{Math.round(settings.masterVolume * 100)}%</output>
      </label>
      <label className="sound-preference-row"><span>Âm hover</span><input type="checkbox" checked={settings.hoverEnabled} onChange={(event) => togglePreference('hoverEnabled', event)} data-audio-silent /></label>
      <label className="sound-preference-row"><span>Âm tương tác</span><input type="checkbox" checked={settings.interactionEnabled} onChange={(event) => togglePreference('interactionEnabled', event)} data-audio-silent /></label>
      <label className="sound-preference-row"><span>Không khí nền <small>Tùy chọn</small></span><input type="checkbox" checked={settings.ambienceEnabled} onChange={(event) => togglePreference('ambienceEnabled', event)} data-audio-silent /></label>
      <p>Âm thanh gốc FOGLOG · lưu trên thiết bị này</p>
    </section>}
  </div>;
}
