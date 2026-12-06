import { lazy, Suspense, useRef, useState } from 'react';
import { playFoglogAudioEvent } from '../audio/audio-manager.js';

const EntityRoulette = lazy(() => import('./EntityRoulette.jsx'));

export default function EntityRouletteEntry({ triggerClassName = 'button button-quiet', triggerLabel = "The Entity's Roulette", triggerIcon = '⤨', ...rouletteProps }) {
  const triggerRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [openRequest, setOpenRequest] = useState(0);
  const open = (event) => {
    setLoaded(true);
    setOpenRequest((value) => value + 1);
    playFoglogAudioEvent('modal.open', event.nativeEvent);
  };

  return <>
    <button ref={triggerRef} type="button" className={triggerClassName} onClick={open} data-audio-silent>
      {triggerLabel} {triggerIcon && <span aria-hidden="true">{triggerIcon}</span>}
    </button>
    {loaded && <Suspense fallback={null}><EntityRoulette {...rouletteProps} triggerRef={triggerRef} showTrigger={false} openRequest={openRequest} /></Suspense>}
  </>;
}
