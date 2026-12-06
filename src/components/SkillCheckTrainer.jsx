import { useCallback, useEffect, useRef, useState } from 'react';
import { playFoglogAudioEvent } from '../audio/audio-manager.js';
import { classifyPracticeSkillCheck } from '../lib/academy.js';

const createAngle = () => Math.floor(Math.random() * 70);

export default function SkillCheckTrainer() {
  const trainerRef = useRef(null);
  const needleRef = useRef(null);
  const readyRef = useRef(true);
  const angleRef = useRef(createAngle());
  const [running, setRunning] = useState(true);
  const [result, setResult] = useState('Chờ vòng quay đi tới vùng thành công.');
  const [stats, setStats] = useState({ attempts: 0, good: 0, great: 0, miss: 0, streak: 0, best: 0 });

  useEffect(() => {
    if (!running) return undefined;
    let frame = 0;
    let previous = performance.now();
    const step = (now) => {
      const delta = Math.min(50, now - previous);
      previous = now;
      angleRef.current = (angleRef.current + delta * 0.12) % 360;
      if (needleRef.current) needleRef.current.style.transform = `rotate(${angleRef.current}deg)`;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  const check = useCallback(() => {
    if (!readyRef.current) return;
    readyRef.current = false;
    const outcome = classifyPracticeSkillCheck(angleRef.current);
    setRunning(false);
    setStats((current) => {
      const streak = outcome === 'miss' ? 0 : current.streak + 1;
      return {
        attempts: current.attempts + 1,
        good: current.good + (outcome === 'good' ? 1 : 0),
        great: current.great + (outcome === 'great' ? 1 : 0),
        miss: current.miss + (outcome === 'miss' ? 1 : 0),
        streak,
        best: Math.max(current.best, streak),
      };
    });
    const messages = {
      great: 'Great! Kim dừng trong vùng Great của mô phỏng.',
      good: 'Good! Kim nằm trong vùng thành công.',
      miss: 'Trượt. Thử canh lại khi kim đi qua vùng sáng.',
    };
    setResult(messages[outcome]);
    playFoglogAudioEvent(outcome === 'miss' ? 'ui.error' : 'ui.confirm');
  }, [running]);

  const nextAttempt = () => {
    angleRef.current = createAngle();
    if (needleRef.current) needleRef.current.style.transform = `rotate(${angleRef.current}deg)`;
    readyRef.current = true;
    setResult('Chờ vòng quay đi tới vùng thành công.');
    setRunning(true);
  };

  const reset = () => {
    angleRef.current = createAngle();
    readyRef.current = true;
    setStats({ attempts: 0, good: 0, great: 0, miss: 0, streak: 0, best: 0 });
    setResult('Đã xóa thống kê. Bắt đầu lượt mới.');
    setRunning(true);
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.code === 'Space' || event.code === 'Enter') && trainerRef.current?.contains(document.activeElement) && !(document.activeElement instanceof HTMLButtonElement)) {
        event.preventDefault();
        check();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [check]);

  const accuracy = stats.attempts ? Math.round(((stats.good + stats.great) / stats.attempts) * 100) : 0;
  return <section className="skill-check-trainer" ref={trainerRef} aria-labelledby="skill-check-training-title">
    <div className="skill-trainer-copy"><p className="eyebrow">PRACTICE / NOT GAME FOOTAGE</p><h2 id="skill-check-training-title">Canh kim, giữ nhịp</h2><p>Đây là mô phỏng phản xạ với tốc độ và vùng cố định. Game thật có thể đổi tốc độ, vùng thành công, góc bắt đầu và hậu quả theo hành động, Perk hoặc Power.</p>
      <div className="skill-trainer-legend"><span><i className="is-good" /> Good</span><span><i className="is-great" /> Great</span><span><i className="is-miss" /> Trượt</span></div>
    </div>
    <div className="skill-training-console">
      <div className="skill-dial" aria-hidden="true"><div className="skill-dial-zones" /><div className="skill-dial-needle" ref={needleRef} /><span className="skill-dial-center">FOG</span></div>
      <p className="skill-feedback" role="status" aria-live="polite">{result}</p>
      <div className="skill-training-actions"><button type="button" className="button button-primary" disabled={!running} onClick={check}>Dừng kim <kbd>Space</kbd></button><button type="button" className="text-button" onClick={nextAttempt}>Lượt tiếp</button><button type="button" className="text-button" onClick={reset}>Xóa thống kê</button></div>
      <dl className="skill-training-stats"><div><dt>Lượt</dt><dd>{stats.attempts}</dd></div><div><dt>Good</dt><dd>{stats.good}</dd></div><div><dt>Great</dt><dd>{stats.great}</dd></div><div><dt>Trượt</dt><dd>{stats.miss}</dd></div><div><dt>Chuỗi tốt nhất</dt><dd>{stats.best}</dd></div><div><dt>Chính xác</dt><dd>{accuracy}%</dd></div></dl>
      <p className="skill-training-hint">Dùng chạm hoặc click, Enter/Space khi nút đang được focus. Âm báo theo cài đặt âm thanh FOGLOG.</p>
    </div>
  </section>;
}
