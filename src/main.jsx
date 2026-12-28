import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Bomb, Flag, RotateCcw, Trophy, Clock3, Settings2, Sparkles, MousePointer2, ChevronDown } from 'lucide-react';
import './styles.css';

const PRESETS = {
  Beginner: { rows: 9, cols: 9, mines: 10 },
  Intermediate: { rows: 16, cols: 16, mines: 40 },
  Expert: { rows: 16, cols: 30, mines: 99 },
};

const makeBoard = (rows, cols) => Array.from({ length: rows * cols }, (_, id) => ({
  id, mine: false, adjacent: 0, revealed: false, flagged: false, exploded: false,
}));

const neighbors = (id, rows, cols) => {
  const r = Math.floor(id / cols), c = id % cols, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
  }
  return out;
};

function seedBoard(rows, cols, mineCount, safeId) {
  const board = makeBoard(rows, cols);
  const safe = new Set([safeId, ...neighbors(safeId, rows, cols)]);
  const candidates = board.map(c => c.id).filter(id => !safe.has(id));
  // If a tiny custom board leaves too few candidates, protect only the first cell.
  const pool = candidates.length >= mineCount ? candidates : board.map(c => c.id).filter(id => id !== safeId);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  pool.slice(0, mineCount).forEach(id => { board[id].mine = true; });
  board.forEach(cell => {
    if (!cell.mine) cell.adjacent = neighbors(cell.id, rows, cols).filter(id => board[id].mine).length;
  });
  return board;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function App() {
  const [difficulty, setDifficulty] = useState('Beginner');
  const [custom, setCustom] = useState(false);
  const [settings, setSettings] = useState(PRESETS.Beginner);
  const [board, setBoard] = useState(() => makeBoard(9, 9));
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState('ready');
  const [elapsed, setElapsed] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [bestTimes, setBestTimes] = useState(() => {
    try { return JSON.parse(localStorage.getItem('minesweeper-best-times') || '{}'); } catch { return {}; }
  });
  const [showSettings, setShowSettings] = useState(false);
  const timerRef = useRef(null);
  const { rows, cols, mines } = settings;
  const flags = useMemo(() => board.filter(c => c.flagged).length, [board]);
  const remaining = mines - flags;
  const won = status === 'won';
  const lost = status === 'lost';
  const bestKey = custom ? 'Custom' : difficulty;
  const best = bestTimes[bestKey];

  const reset = useCallback((nextSettings = settings, nextDifficulty = difficulty, isCustom = custom) => {
    clearInterval(timerRef.current);
    setSettings(nextSettings);
    setDifficulty(nextDifficulty);
    setCustom(isCustom);
    setBoard(makeBoard(nextSettings.rows, nextSettings.cols));
    setStarted(false);
    setStatus('ready');
    setElapsed(0);
    setFlagMode(false);
    setShowSettings(false);
  }, [settings, difficulty, custom]);

  useEffect(() => {
    if (started && status === 'playing') {
      timerRef.current = setInterval(() => setElapsed(t => t + 1), 1000);
      return () => clearInterval(timerRef.current);
    }
    clearInterval(timerRef.current);
  }, [started, status]);

  useEffect(() => () => clearInterval(timerRef.current), []);

  const finish = useCallback((nextBoard, nextStatus) => {
    setBoard(nextBoard);
    setStatus(nextStatus);
    clearInterval(timerRef.current);
    if (nextStatus === 'won') {
      const key = custom ? 'Custom' : difficulty;
      setBestTimes(prev => {
        const next = { ...prev, [key]: prev[key] == null ? elapsed : Math.min(prev[key], elapsed) };
        localStorage.setItem('minesweeper-best-times', JSON.stringify(next));
        return next;
      });
    }
  }, [custom, difficulty, elapsed]);

  const openCell = useCallback((id) => {
    if (status === 'won' || status === 'lost' || board[id]?.flagged || board[id]?.revealed) return;
    let next = board.map(c => ({ ...c }));
    if (!started) {
      next = seedBoard(rows, cols, mines, id);
      setStarted(true);
      setStatus('playing');
    }
    const cell = next[id];
    if (cell.mine) {
      cell.exploded = true;
      next.forEach(c => { if (c.mine) c.revealed = true; });
      finish(next, 'lost');
      return;
    }
    const queue = [id], seen = new Set();
    while (queue.length) {
      const current = queue.shift();
      if (seen.has(current)) continue;
      seen.add(current);
      const target = next[current];
      if (!target || target.flagged || target.revealed || target.mine) continue;
      target.revealed = true;
      if (target.adjacent === 0) neighbors(current, rows, cols).forEach(n => {
        if (!seen.has(n) && !next[n].revealed) queue.push(n);
      });
    }
    const safeCells = next.filter(c => !c.mine);
    if (safeCells.every(c => c.revealed)) finish(next, 'won');
    else setBoard(next);
  }, [board, status, started, rows, cols, mines, finish]);

  const toggleFlag = useCallback((id) => {
    if (status === 'won' || status === 'lost' || board[id]?.revealed) return;
    setBoard(prev => prev.map(c => c.id === id ? { ...c, flagged: !c.flagged } : c));
  }, [board, status]);

  const handleCell = (id) => {
    if (flagMode) toggleFlag(id); else openCell(id);
  };

  const chooseDifficulty = (name) => {
    reset(PRESETS[name], name, false);
  };

  const applyCustom = (e) => {
    e.preventDefault();
    const r = Math.max(5, Math.min(24, Number(settings.rows) || 9));
    const c = Math.max(5, Math.min(30, Number(settings.cols) || 9));
    const m = Math.max(1, Math.min(r * c - 9, Number(settings.mines) || 10));
    reset({ rows: r, cols: c, mines: m }, 'Custom', true);
  };

  const statusText = won ? 'Board cleared — nice work!' : lost ? 'Boom. Better luck next time.' : started ? 'Find every safe square' : 'Ready when you are';
  const statusIcon = won ? <Trophy size={16}/> : lost ? <Bomb size={16}/> : <Sparkles size={16}/>;

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="topbar">
        <a className="brand" href="#" onClick={e => e.preventDefault()}>
          <span className="brand-mark"><Bomb size={19}/></span>
          <span>mine<span className="brand-accent">sweeper</span></span>
        </a>
        <div className="top-actions">
          <span className="online-pill"><span /> Offline ready</span>
          <button className="icon-button" aria-label="Game settings" onClick={() => setShowSettings(v => !v)}><Settings2 size={18}/></button>
        </div>
      </header>

      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-line" /> THE CLASSIC, REIMAGINED</div>
        <h1>Clear your mind.<br/><span>Clear the board.</span></h1>
        <p className="hero-copy">A little logic. A little luck. Try not to explode.</p>
      </section>

      <section className="game-wrap">
        <div className="game-topline">
          <div>
            <div className="section-label">CURRENT GAME</div>
            <div className="difficulty-title">{custom ? 'Custom' : difficulty}<ChevronDown size={16}/></div>
          </div>
          <div className="difficulty-tabs">
            {Object.keys(PRESETS).map(name => <button key={name} className={`difficulty-tab ${!custom && difficulty === name ? 'active' : ''}`} onClick={() => chooseDifficulty(name)}>{name}</button>)}
          </div>
        </div>

        <div className="stats-row">
          <div className="stat-card">
            <div className="stat-label"><Bomb size={14}/> MINES LEFT</div>
            <div className="stat-value">{String(remaining).padStart(3, '0')}</div>
          </div>
          <button className={`face-button ${won ? 'happy' : lost ? 'sad' : ''}`} onClick={() => reset()} aria-label="Restart game">{won ? '😎' : lost ? '😵' : '🙂'}<span>RESTART</span></button>
          <div className="stat-card stat-right">
            <div className="stat-label"><Clock3 size={14}/> TIME</div>
            <div className="stat-value">{formatTime(elapsed)}</div>
          </div>
        </div>

        <div className={`game-status ${won ? 'status-win' : lost ? 'status-loss' : ''}`}>
          <span className="status-icon">{statusIcon}</span><span>{statusText}</span>
          {won && best != null && <span className="status-best">Best {formatTime(best)}</span>}
        </div>

        <div className="board-frame">
          <div className="board-scroll">
            <div className="board" style={{ '--cols': cols, '--cell': cols > 20 ? '27px' : cols > 16 ? '30px' : '36px' }} role="grid" aria-label={`${rows} by ${cols} Minesweeper board`}>
              {board.map(cell => {
                const showMine = cell.revealed && cell.mine;
                return <button
                  key={cell.id}
                  className={`cell ${cell.revealed ? 'revealed' : ''} ${cell.exploded ? 'exploded' : ''} ${cell.flagged ? 'flagged' : ''} ${cell.revealed && cell.adjacent ? `n${cell.adjacent}` : ''}`}
                  onClick={() => handleCell(cell.id)}
                  onContextMenu={e => { e.preventDefault(); toggleFlag(cell.id); }}
                  aria-label={`Cell ${cell.id + 1}${cell.flagged ? ', flagged' : cell.revealed ? ', revealed' : ', hidden'}`}
                  role="gridcell"
                >
                  {cell.flagged && !cell.revealed ? <Flag size={14} fill="currentColor"/> : showMine ? <Bomb size={15} fill="currentColor"/> : cell.revealed && cell.adjacent > 0 ? cell.adjacent : ''}
                </button>;
              })}
            </div>
          </div>
        </div>

        <div className="board-tools">
          <button className={`tool-button ${flagMode ? 'tool-active' : ''}`} onClick={() => setFlagMode(v => !v)}>
            <Flag size={16}/> {flagMode ? 'Flag mode on' : 'Flag mode'} <span className="tool-hint">Mobile</span>
          </button>
          <div className="tool-note"><MousePointer2 size={14}/> Right-click any tile to place a flag</div>
        </div>

        {showSettings && <form className="custom-panel" onSubmit={applyCustom}>
          <div className="custom-heading">Custom board <span>Make it your challenge</span></div>
          <div className="custom-fields">
            <label>Rows<input type="number" min="5" max="24" value={settings.rows} onChange={e => setSettings(s => ({...s, rows: e.target.value}))}/></label>
            <label>Columns<input type="number" min="5" max="30" value={settings.cols} onChange={e => setSettings(s => ({...s, cols: e.target.value}))}/></label>
            <label>Mines<input type="number" min="1" value={settings.mines} onChange={e => setSettings(s => ({...s, mines: e.target.value}))}/></label>
          </div>
          <button className="primary-button" type="submit">Start custom game</button>
        </form>}

        <div className="game-footer">
          <div className="best-time"><Trophy size={15}/><span>PERSONAL BEST</span><strong>{best == null ? '--:--' : formatTime(best)}</strong></div>
          <button className="new-game-button" onClick={() => reset()}><RotateCcw size={14}/> New game</button>
        </div>
      </section>

      <section className="how-to">
        <div className="how-title">HOW TO PLAY <span>— THREE SIMPLE RULES</span></div>
        <div className="how-grid">
          <div className="how-card"><span className="how-number">01</span><div className="how-icon safe-icon">3</div><h3>Reveal</h3><p>Tap a tile to reveal what's underneath. Numbers show nearby mines.</p></div>
          <div className="how-card"><span className="how-number">02</span><div className="how-icon flag-icon"><Flag size={19}/></div><h3>Mark</h3><p>Flag the tiles you think are hiding a mine. Trust your logic.</p></div>
          <div className="how-card"><span className="how-number">03</span><div className="how-icon win-icon"><Trophy size={19}/></div><h3>Win</h3><p>Reveal every safe tile to clear the board and beat your best time.</p></div>
        </div>
      </section>

      <footer><span>MINESWEEPER</span><span>BUILT FOR THE LOVE OF A GOOD PUZZLE</span><span>© {new Date().getFullYear()}</span></footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
