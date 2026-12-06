import { Children, isValidElement, useEffect, useId, useMemo, useRef, useState } from 'react';
import { playFoglogAudioEvent } from '../audio/audio-manager.js';

function getText(child) {
  if (Array.isArray(child)) return child.map(getText).join('');
  if (isValidElement(child)) return getText(child.props.children);
  return typeof child === 'string' || typeof child === 'number' ? String(child) : '';
}

export default function SelectMenu({ value, onChange, children, className = '', disabled = false, audioEvent, audioHoverEvent, audioOptionEvent, ...buttonProps }) {
  const id = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const typeaheadRef = useRef('');
  const typeaheadTimerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const options = useMemo(() => Children.toArray(children)
    .filter((option) => isValidElement(option) && option.type === 'option')
    .map((option, index) => ({
      key: option.key || `${id}-option-${index}`,
      value: String(option.props.value ?? getText(option.props.children)),
      label: getText(option.props.children),
      disabled: Boolean(option.props.disabled),
    })), [children, id]);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === String(value ?? '')));
  const selected = options[selectedIndex];
  const listId = `${id}-listbox`;

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        playFoglogAudioEvent('ui.back', event);
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(typeaheadTimerRef.current), []);

  const moveActive = (direction, from = activeIndex) => {
    if (!options.length) return;
    for (let step = 1; step <= options.length; step += 1) {
      const next = (from + direction * step + options.length) % options.length;
      if (!options[next].disabled) { setActiveIndex(next); return; }
    }
  };

  const choose = (option) => {
    if (!option || option.disabled) return;
    onChange?.({ target: { value: option.value } });
    setOpen(false);
    buttonRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex);
        setOpen(true);
      } else moveActive(event.key === 'ArrowDown' ? 1 : -1);
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const indexes = options.map((option, index) => option.disabled ? -1 : index).filter((index) => index >= 0);
      const next = event.key === 'Home' ? indexes[0] : indexes.at(-1);
      if (next != null) { setActiveIndex(next); setOpen(true); }
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) {
        const option = options[activeIndex];
        const eventName = typeof audioOptionEvent === 'function' ? audioOptionEvent(option?.value) : audioOptionEvent;
        event.nativeEvent.__foglogAudioEvent = eventName || 'ui.click';
        choose(option);
      } else {
        event.nativeEvent.__foglogAudioEvent = audioEvent || 'ui.click';
        setActiveIndex(selectedIndex); setOpen(true);
      }
      return;
    }
    if (event.key === 'Tab') { setOpen(false); return; }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      typeaheadRef.current += event.key.toLocaleLowerCase('vi');
      window.clearTimeout(typeaheadTimerRef.current);
      typeaheadTimerRef.current = window.setTimeout(() => { typeaheadRef.current = ''; }, 650);
      const start = open ? activeIndex + 1 : 0;
      const ordered = [...options.slice(start), ...options.slice(0, start)];
      const match = ordered.find((option) => !option.disabled && option.label.toLocaleLowerCase('vi').startsWith(typeaheadRef.current));
      if (match) {
        const next = options.indexOf(match);
        setActiveIndex(next);
        setOpen(true);
      }
    }
  };

  return <span className={`fog-select ${open ? 'is-open' : ''}${className ? ` ${className}` : ''}`} ref={rootRef}>
    <button
      {...buttonProps}
      ref={buttonRef}
      className="fog-select-trigger"
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listId}
      aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
      disabled={disabled}
      data-audio-event={audioEvent}
      data-audio-hover={audioHoverEvent}
      onClick={() => { setActiveIndex(selectedIndex); setOpen((current) => !current); }}
      onKeyDown={handleKeyDown}
    >
      <span className="fog-select-value">{selected?.label || '—'}</span>
      <svg className="fog-select-chevron" viewBox="0 0 14 14" aria-hidden="true"><path d="m3 5 4 4 4-4" /></svg>
    </button>
    {open && <span className="fog-select-popover" id={listId} role="listbox" aria-label={buttonProps['aria-label']}>
      {options.map((option, index) => <button
        className={`fog-select-option${index === selectedIndex ? ' is-selected' : ''}${index === activeIndex ? ' is-active' : ''}`}
        id={`${id}-option-${index}`}
        key={option.key}
        type="button"
        role="option"
        aria-selected={index === selectedIndex}
        disabled={option.disabled}
        data-audio-event={typeof audioOptionEvent === 'function' ? audioOptionEvent(option.value) : audioOptionEvent}
        onMouseEnter={() => setActiveIndex(index)}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => choose(option)}
      >{option.label}</button>)}
    </span>}
  </span>;
}
