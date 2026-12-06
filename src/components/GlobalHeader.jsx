import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import locales from '../data/repositories/ui-locales.js';
import { playFoglogAudioEvent } from '../audio/audio-manager.js';
import AmbientAudio from './AmbientAudio.jsx';

const GlobalSearchDialog = lazy(() => import('./GlobalSearchDialog.jsx'));
const navigation = ['/', '/characters/', '/perks/', '/builds/', '/knowledge/', '/lore/', '/updates/'];

function isNavigationCurrent(href, path) {
  if (path === href || (href !== '/' && path.startsWith(href))) return true;
  if (href === '/characters/' && (/^\/(killers|survivors)(\/|$)/.test(path))) return true;
  if (href === '/knowledge/' && (/^\/(addons|tier-list)(\/|$)/.test(path))) return true;
  if (href === '/builds/' && path.startsWith('/builds/')) return true;
  return false;
}

export default function GlobalHeader({ path = '/' }) {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState('Ctrl K');
  const [locale, setLocale] = useState('vi');
  const [showBackToTop, setShowBackToTop] = useState(false);
  const searchOpenRef = useRef(searchOpen);
  searchOpenRef.current = searchOpen;

  useEffect(() => {
    try { setLocale(localStorage.getItem('foglog-locale') || 'vi'); } catch { /* storage may be unavailable */ }
    setShortcutLabel(/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K');
    const keydown = (event) => {
      const target = event.target;
      const editing = target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName);
      if (!editing && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        const next = !searchOpenRef.current;
        if (next) { setSearchMounted(true); playFoglogAudioEvent('modal.open', event); }
        else playFoglogAudioEvent('modal.close', event);
        setSearchOpen(next);
        return;
      }
      if (event.key === '/' && !editing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        setSearchMounted(true);
        setSearchOpen(true);
        playFoglogAudioEvent('modal.open', event);
      }
      if (event.key === 'Escape') {
        if (searchOpenRef.current) playFoglogAudioEvent('modal.close', event);
        setSearchOpen(false);
        setOpen(false);
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  useEffect(() => {
    let shown = false;
    const updateVisibility = () => {
      const next = window.scrollY > 360;
      if (next !== shown) { shown = next; setShowBackToTop(next); }
    };
    window.addEventListener('scroll', updateVisibility, { passive: true });
    updateVisibility();
    return () => window.removeEventListener('scroll', updateVisibility);
  }, []);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const previous = document.activeElement;
    const frame = requestAnimationFrame(() => document.querySelector('#global-search')?.focus());
    const trap = (event) => {
      if (event.key !== 'Tab') return;
      const root = document.querySelector('.global-search-dialog');
      const focusable = root ? [...root.querySelectorAll('input, button, a[href], select, textarea, [tabindex]:not([tabindex="-1"])')].filter((item) => !item.disabled) : [];
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0]; const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', trap);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', trap); if (previous?.focus) previous.focus(); };
  }, [searchOpen]);

  const copy = locales[locale] || locales.vi;
  const switchLocale = () => {
    const next = locale === 'vi' ? 'en' : 'vi'; setLocale(next);
    try { localStorage.setItem('foglog-locale', next); } catch { /* storage may be unavailable */ }
    window.dispatchEvent(new CustomEvent('foglog-locale-change', { detail: next }));
  };
  const toggleSearch = (event) => {
    const next = !searchOpen;
    if (next) setSearchMounted(true);
    playFoglogAudioEvent(next ? 'modal.open' : 'modal.close', event?.nativeEvent || event);
    setSearchOpen(next);
  };

  return <>
    <a className="skip-link" href="#main-content">Bỏ qua điều hướng</a>
    <header className="site-header" id="page-top">
      <a className="brand" href="/" aria-label="FOGLOG — trang chủ">
        <img className="brand-mark" src="/images/foglog-logo.png" width="256" height="256" alt="" aria-hidden="true" />
        <span>FOGLOG</span><small>DBD field archive</small>
      </a>
      <button className="mobile-menu-button" type="button" aria-label={open ? 'Đóng menu chính' : 'Mở menu chính'} aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen((value) => !value)}><span className="mobile-menu-label">{open ? 'Đóng' : 'Menu'}</span><span aria-hidden="true">{open ? '×' : '☰'}</span></button>
      <nav className={`site-nav${open ? ' is-open' : ''}`} id="site-nav" aria-label="Điều hướng chính">
        {navigation.map((href, index) => <a className={isNavigationCurrent(href, path) ? 'is-current' : ''} href={href} key={href} onClick={() => setOpen(false)}>{copy.nav[index]}</a>)}
      </nav>
      <div className="header-tools">
        <AmbientAudio />
        <button className="search-trigger" type="button" aria-expanded={searchOpen} aria-controls="global-search-panel" onClick={toggleSearch} data-audio-silent><span aria-hidden="true">⌕</span><span>{copy.search}</span><kbd>{shortcutLabel}</kbd></button>
        <button className="locale-switch" type="button" onClick={switchLocale} aria-label={`Switch interface language; current: ${copy.localeName}`} data-audio-event="ui.toggle">{locale === 'vi' ? 'VI' : 'EN'}</button>
      </div>
    </header>
    {showBackToTop && <button className="back-to-top" type="button" aria-label="Cuộn lên đầu trang" title="Lên đầu trang" data-audio-event="ui.back" onClick={(event) => { event.preventDefault(); const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; if (reducedMotion) window.scrollTo(0, 0); else window.scrollTo({ top: 0, behavior: 'smooth' }); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6.5 10.5 12 5" /></svg><span>Đầu trang</span></button>}
    {locale === 'en' && <div className="locale-note" role="status">{locales.contentCoverage}</div>}
    {searchMounted && <Suspense fallback={null}><GlobalSearchDialog open={searchOpen} copy={copy} onClose={() => setSearchOpen(false)} /></Suspense>}
  </>;
}
