import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ArrowRight, CircleHelp, Handshake, Info, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

type Mark = 'X' | 'O';
type Player = { name: string; mark: Mark };
type Scores = { X: number; O: number; draws: number };
type View = 'setup' | 'game';
type Result = { type: 'win'; mark: Mark; line: number[] } | { type: 'draw' };

const STORAGE_KEY = 'jogo-da-velha-state';
const queryClient = new QueryClient();
const winningLines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const emptyScores: Scores = { X: 0, O: 0, draws: 0 };

function readSavedGame() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return { names: ['', ''], scores: emptyScores, starterIndex: 0 };
    const parsed = JSON.parse(saved) as Partial<{ names: string[]; scores: Scores; starterIndex: number }>;
    return {
      names: Array.isArray(parsed.names) ? [String(parsed.names[0] ?? ''), String(parsed.names[1] ?? '')] : ['', ''],
      scores: {
        X: Number(parsed.scores?.X) || 0,
        O: Number(parsed.scores?.O) || 0,
        draws: Number(parsed.scores?.draws) || 0,
      },
      starterIndex: parsed.starterIndex === 1 ? 1 : 0,
    };
  } catch {
    return { names: ['', ''], scores: emptyScores, starterIndex: 0 };
  }
}

function getResult(board: Array<Mark | null>): Result | null {
  for (const line of winningLines) {
    const [first, second, third] = line;
    const mark = board[first];
    if (mark && mark === board[second] && mark === board[third]) {
      return { type: 'win', mark, line };
    }
  }
  return board.every(Boolean) ? { type: 'draw' } : null;
}

function Home() {
  const saved = useMemo(readSavedGame, []);
  const [view, setView] = useState<View>('setup');
  const [names, setNames] = useState<[string, string]>([saved.names[0], saved.names[1]]);
  const [scores, setScores] = useState<Scores>(saved.scores);
  const [starterIndex, setStarterIndex] = useState(saved.starterIndex);
  const [board, setBoard] = useState<Array<Mark | null>>(() => Array(9).fill(null));
  const [result, setResult] = useState<Result | null>(null);
  const [lastMove, setLastMove] = useState<number | null>(null);
  const [roundKey, setRoundKey] = useState(0);
  const [errors, setErrors] = useState<[string, string]>(['', '']);

  const players: [Player, Player] = [
    { name: names[0] || 'Jogador X', mark: 'X' },
    { name: names[1] || 'Jogador O', mark: 'O' },
  ];
  const moveCount = board.filter(Boolean).length;
  const currentIndex = (starterIndex + moveCount) % 2;
  const currentPlayer = players[currentIndex];
  const winner = result?.type === 'win' ? players.find((player) => player.mark === result.mark) : null;
  const statusText = result
    ? result.type === 'win'
      ? `${winner?.name ?? 'Jogador'} venceu a rodada`
      : 'A rodada terminou em empate'
    : `${currentPlayer.name} joga agora`;

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ names, scores, starterIndex }));
  }, [names, scores, starterIndex]);

  function validateNames() {
    const nextErrors: [string, string] = ['', ''];
    names.forEach((name, index) => {
      const cleanName = name.trim();
      if (!cleanName) nextErrors[index] = 'Digite um nome para continuar.';
      else if (cleanName.length > 18) nextErrors[index] = 'Use até 18 caracteres.';
    });
    setErrors(nextErrors);
    return !nextErrors[0] && !nextErrors[1];
  }

  function startGame(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateNames()) return;
    setNames([names[0].trim(), names[1].trim()] as [string, string]);
    setBoard(Array(9).fill(null));
    setResult(null);
    setLastMove(null);
    setView('game');
  }

  function playCell(index: number) {
    if (board[index] || result) return;
    const nextBoard = [...board];
    nextBoard[index] = currentPlayer.mark;
    const nextResult = getResult(nextBoard);
    setBoard(nextBoard);
    setLastMove(index);
    if (nextResult) {
      setResult(nextResult);
      setScores((previous) => nextResult.type === 'draw'
        ? { ...previous, draws: previous.draws + 1 }
        : { ...previous, [nextResult.mark]: previous[nextResult.mark] + 1 });
    }
  }

  function newRound() {
    const nextStarter = (starterIndex + 1) % 2;
    setStarterIndex(nextStarter);
    setBoard(Array(9).fill(null));
    setResult(null);
    setLastMove(null);
    setRoundKey((key) => key + 1);
  }

  function resetGame() {
    window.localStorage.removeItem(STORAGE_KEY);
    setNames(['', '']);
    setScores(emptyScores);
    setStarterIndex(0);
    setBoard(Array(9).fill(null));
    setResult(null);
    setLastMove(null);
    setErrors(['', '']);
    setView('setup');
  }

  function updateName(index: 0 | 1, value: string) {
    setNames((previous) => {
      const next: [string, string] = [...previous];
      next[index] = value;
      return next;
    });
    setErrors((previous) => {
      const next: [string, string] = [...previous];
      next[index] = '';
      return next;
    });
  }

  return (
    <main className="app-shell">
      <div className="app-container">
        <header className="topbar">
          <div className="brand" aria-label="Jogo da Velha">
            <span className="brand-mark" aria-hidden="true">×</span>
            <span>
              <span className="brand-name">Jogo da Velha</span>
              <span className="brand-sub">duelo amistoso · mesa 01</span>
            </span>
          </div>
          {view === 'game' && (
            <button className="button button-quiet" type="button" onClick={resetGame} data-testid="button-reset-game">
              <RotateCcw size={15} aria-hidden="true" /> Reiniciar jogo
            </button>
          )}
        </header>

        {view === 'setup' ? (
          <section className="enter-view" aria-labelledby="setup-title">
            <div className="intro">
              <div className="eyebrow">Uma rodada, uma história</div>
              <h1 id="setup-title">Quem vai deixar a primeira marca?</h1>
              <p>Chame alguém para perto, escolham seus nomes e disputem o centro do tabuleiro. Aqui, cada casa conta.</p>
            </div>
            <div className="setup-layout">
              <form className="panel setup-panel" onSubmit={startGame} noValidate>
                <div className="panel-heading">
                  <div>
                    <div className="eyebrow">Preparar a mesa</div>
                    <h2>Apresentem-se</h2>
                  </div>
                  <span className="round-chip"><Sparkles size={13} aria-hidden="true" /> 2 jogadores</span>
                </div>
                <div className="players-form">
                  {players.map((player, index) => (
                    <div key={player.mark}>
                      <label className="field-label" htmlFor={`player-${player.mark}`}>
                        <span>Jogador {index + 1}</span>
                        <span className="symbol-label">símbolo {player.mark}</span>
                      </label>
                      <input
                        id={`player-${player.mark}`}
                        className={`name-input${errors[index] ? ' invalid' : ''}`}
                        value={names[index]}
                        onChange={(event) => updateName(index as 0 | 1, event.target.value)}
                        placeholder={index === 0 ? 'Ex.: Nina' : 'Ex.: Caio'}
                        maxLength={24}
                        autoComplete="off"
                        aria-invalid={Boolean(errors[index])}
                        aria-describedby={`error-${player.mark}`}
                        data-testid={`input-player-${player.mark}`}
                      />
                      <div className="field-error" id={`error-${player.mark}`} role="alert">{errors[index]}</div>
                    </div>
                  ))}
                </div>
                <div className="form-footer">
                  <div className="form-note"><Info size={15} aria-hidden="true" /> X começa a primeira rodada</div>
                  <button className="button button-primary" type="submit" data-testid="button-start-game">
                    Começar partida <ArrowRight size={17} aria-hidden="true" />
                  </button>
                </div>
              </form>
              <aside className="panel rules-panel">
                <div>
                  <div className="eyebrow">Antes do duelo</div>
                  <h3>Rápido de aprender.<br />Difícil de largar.</h3>
                </div>
                <ol className="rule-list">
                  <li><span className="rule-number">01</span><span>Escolha uma casa vazia por vez.</span></li>
                  <li><span className="rule-number">02</span><span>Alinhe três símbolos na horizontal, vertical ou diagonal.</span></li>
                  <li><span className="rule-number">03</span><span>Sem vencedor? O tabuleiro cheio vira empate.</span></li>
                </ol>
              </aside>
            </div>
            <p className="footer">Seu placar fica salvo neste dispositivo para a próxima visita.</p>
          </section>
        ) : (
          <section className="enter-view" aria-labelledby="game-title">
            <div className="intro">
              <div className="eyebrow">Rodada {roundKey + 1} · sem pressa</div>
              <h1 id="game-title">A mesa está aberta.</h1>
              <p>Observe o movimento, ocupe seu espaço e deixe o próximo lance falar.</p>
            </div>
            <div className="play-layout">
              <div className="game-main">
                <div className="turn-banner" aria-live="polite" data-testid="status-current-turn">
                  <div className="turn-copy">
                    <span className={`turn-symbol ${currentPlayer.mark.toLowerCase()}`} aria-hidden="true">{currentPlayer.mark}</span>
                    <div>
                      <div className="turn-title">{statusText}</div>
                      <div className="turn-caption">{result ? 'Veja o resultado ao lado' : 'Escolha uma casa vazia'}</div>
                    </div>
                  </div>
                  <CircleHelp size={18} color="hsl(var(--muted-foreground))" aria-label="Cada jogador joga uma vez por turno" />
                </div>
                <div className="board-wrap new-round" key={roundKey}>
                  <div className="board" role="grid" aria-label="Tabuleiro de jogo da velha">
                    {board.map((mark, index) => (
                      <button
                        className={`cell ${mark ? mark.toLowerCase() : ''}${result?.type === 'win' && result.line.includes(index) ? ' winner' : ''}`}
                        key={index}
                        type="button"
                        role="gridcell"
                        disabled={Boolean(mark) || Boolean(result)}
                        onClick={() => playCell(index)}
                        aria-label={mark ? `Casa ${index + 1}: ${mark}` : `Casa ${index + 1}, vazia`}
                        data-testid={`button-cell-${index + 1}`}
                      >
                        {mark && <span className={lastMove === index ? 'mark-pop' : ''}>{mark}</span>}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="game-footnote">
                  <span>Casa vazia · toque ou use Tab + Enter</span>
                  <span>Alternância justa a cada rodada</span>
                </div>
              </div>
              <aside className="panel score-panel" aria-label="Placar da partida">
                <div className="score-heading">
                  <h2>Placar</h2>
                  <Trophy size={19} color="hsl(var(--accent))" aria-hidden="true" />
                </div>
                <div className="score-list">
                  {players.map((player) => (
                    <div className="score-row" key={player.mark} data-testid={`score-row-${player.mark}`}>
                      <div className="score-person">
                        <span className={`score-token ${player.mark.toLowerCase()}`}>{player.mark}</span>
                        <span className="score-name">{player.name}</span>
                      </div>
                      <strong className="score-value" data-testid={`score-${player.mark}`}>{scores[player.mark]}</strong>
                    </div>
                  ))}
                  <div className="score-divider" />
                  <div className="score-row draw-row" data-testid="score-row-draws">
                    <div className="score-person">
                      <span className="score-token">=</span>
                      <span className="score-name">Empates</span>
                    </div>
                    <strong className="score-value" data-testid="score-draws">{scores.draws}</strong>
                  </div>
                </div>
                {result && (
                  <div className={`result-card enter-view ${result.type}`} aria-live="assertive" data-testid="status-result">
                    <div className="result-label">Resultado da rodada</div>
                    <div className="result-text">{result.type === 'win' ? `${winner?.name} ganhou!` : 'Deu velha.'}</div>
                  </div>
                )}
                <div className="action-stack">
                  <button className="button button-primary" type="button" onClick={newRound} disabled={!result} data-testid="button-new-round">
                    <Sparkles size={16} aria-hidden="true" /> Nova rodada
                  </button>
                  <button className="button button-secondary" type="button" onClick={resetGame} data-testid="button-reset-game-side">
                    <RotateCcw size={16} aria-hidden="true" /> Reiniciar jogo
                  </button>
                </div>
                <div className="divider-line">joguem de novo</div>
                <div className="form-note"><Handshake size={16} aria-hidden="true" /> O próximo começo passa para {players[(starterIndex + 1) % 2].name}.</div>
              </aside>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Router() {
  return (
    <ErrorBoundary resetKey={useLocation()[0]}>
      <Switch>
        <Route path="/" component={Home} />
        <Route component={NotFound} />
      </Switch>
    </ErrorBoundary>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;