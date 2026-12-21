import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Dices, Sparkles, X } from "lucide-react";
import anthemAsset from "@/assets/anthem.mp3.asset.json";
import {
  ESCAPE_QUOTES,
  ESCAPE_TICKER,
  SELECT_TICKER_1,
  SELECT_TICKER_2,
  SHUFFLE_TICKERS,
  SYSTEM_MODAL,
  UPGRADE_QUOTES,
  pick,
  readGambitStatus,
  saveGambitDiscount,
  saveGambitStatus,
  type GambitStatus,
} from "@/lib/gambit";
import {
  sfxBoing,
  sfxClatter,
  sfxPoof,
  sfxPop,
  sfxSteps,
  sfxWhistle,
} from "@/lib/gambit-sfx";

type Phase = "arrive" | "chits" | "shuffle" | "stopped" | "escape" | "select" | "won";
type PieceId = "queen" | "knight" | "rook";
type Slots = Record<PieceId, number>;
type ChitState = "hidden" | "shown" | "folding" | "gone";

const PIECE_LABEL: Record<PieceId, string> = {
  queen: "64% OFF",
  knight: "₹200 OFF",
  rook: "₹100 OFF",
};
const CONFETTI_COLORS = ["#D4AF37", "#F5E7A3", "#722F37", "#FFFFFF", "#E8C55B"];

/* ------------------------------------------------------------------ */
/* Card shown on the payment step                                      */
/* ------------------------------------------------------------------ */

export function GrandmasterGambit({
  total,
  discount,
  onDiscount,
}: {
  total: number;
  discount: number;
  onDiscount: (amount: number) => void;
}) {
  const [status, setStatus] = useState<GambitStatus>("unplayed");
  const [open, setOpen] = useState(false);

  useEffect(() => setStatus(readGambitStatus()), []);

  const skip = () => {
    saveGambitStatus("skipped");
    saveGambitDiscount(0);
    setStatus("skipped");
  };

  const claim = (amount: number) => {
    saveGambitStatus("claimed");
    saveGambitDiscount(amount);
    setStatus("claimed");
    onDiscount(amount);
  };

  if (status === "claimed") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-gold/50 bg-gold/10 p-4 text-sm">
        <Sparkles size={16} className="shrink-0 text-gold" />
        <span>
          <strong className="text-gold">Gambit Bonus Claimed:</strong> −₹{discount} applied to your total. Well played.
        </span>
      </div>
    );
  }

  if (status === "skipped") {
    return (
      <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        Gambit skipped — the Queen keeps her secrets. Continue to payment below.
      </div>
    );
  }

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl border border-gold/40 bg-gradient-to-b from-card to-background p-5 text-center">
        <div className="pointer-events-none absolute inset-x-0 -top-16 h-32 bg-gold/10 blur-3xl" />
        <div className="text-[10px] font-medium uppercase tracking-[0.3em] text-gold">One chance only</div>
        <h3 className="mt-1 font-display text-2xl font-semibold text-gold">Grandmaster's Gambit</h3>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
          Test your instinct before checkout. Win up to 64% OFF your entry fee!
        </p>
        <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-gold-foreground hover:opacity-90"
          >
            <Dices size={16} /> Try Your Luck — Grandmaster's Gambit
          </button>
          <button
            onClick={skip}
            className="rounded-lg border border-border px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground"
          >
            Continue with ₹{total} (Skip Gambit)
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && <GambitGame key="gambit" onDone={claim} onClose={() => setOpen(false)} />}
      </AnimatePresence>
    </>
  );
}

/** Temporary preview launcher: /register?preview-gambit=1 opens the game directly,
 * so the organizer can try the full animation without filling a registration. */
export function GambitPreviewButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 left-4 z-40 rounded-full border border-gold/60 bg-card/95 px-4 py-2 text-xs font-semibold text-gold shadow-lg backdrop-blur hover:opacity-90"
      >
        🎲 Preview Gambit
      </button>
      <AnimatePresence>
        {open && <GambitGame key="preview" onDone={() => setOpen(false)} onClose={() => setOpen(false)} />}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The game itself                                                     */
/* ------------------------------------------------------------------ */

function GambitGame({ onDone, onClose }: { onDone: (amount: number) => void; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>("arrive");
  const [slots, setSlots] = useState<Slots>({ queen: 0, knight: 1, rook: 2 });
  const [chitState, setChitState] = useState<ChitState>("hidden");
  const [ticker, setTicker] = useState("Three Knights step onto the board…");
  const [limbs, setLimbs] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [sprint, setSprint] = useState<{ fromX: number; fromY: number; dir: 1 | -1 } | null>(null);
  const [sysModal, setSysModal] = useState(false);
  const [puff, setPuff] = useState(false);
  const [queenGone, setQueenGone] = useState(false);
  const [picked, setPicked] = useState<PieceId | null>(null);
  const [wonAmount, setWonAmount] = useState(0);
  const [upgradeMsg, setUpgradeMsg] = useState<string | null>(null);
  const [confetti, setConfetti] = useState(false);
  const [dim, setDim] = useState({ w: 420, h: 620 });

  const stageRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const after = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => {
    const stash = timers.current;
    return () => {
      stash.forEach((t) => clearTimeout(t));
      stopChorus();
    };
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setDim({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* Triangular formation: vertex 0 = back-centre (raised), 1 & 2 = front left/right. */
  const s = Math.max(0.62, Math.min(1, dim.w / 440, dim.h / 700));
  const spread = Math.max(Math.min(dim.w * 0.28, 150), 84);
  const topY = -110 * s;
  const bottomY = 100 * s;
  const pieceW = 104 * s;
  const pieceH = 148 * s;
  const vxOf = (v: number) => [0, -spread, spread][v];
  const vyOf = (v: number) => (v === 0 ? topY : bottomY);
  const exitX = (dir: 1 | -1) => dir * (dim.w / 2 + pieceW);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  const swapTwo = () => {
    setSlots((cur) => {
      const ids: PieceId[] = ["queen", "knight", "rook"];
      const a = ids[Math.floor(Math.random() * 3)];
      let b = ids[Math.floor(Math.random() * 3)];
      while (b === a) b = ids[Math.floor(Math.random() * 3)];
      return { ...cur, [a]: cur[b], [b]: cur[a] };
    });
    sfxClatter();
  };

  const runEscape = () => {
    setPhase("escape");
    setTicker(ESCAPE_TICKER);
    after(1000, () => {
      setLimbs(true);
      setBubble(pick(ESCAPE_QUOTES));
      sfxBoing();
    });
    after(4100, () => {
      setBubble(null);
      sfxWhistle();
      const v = slotsRef.current.queen;
      const dir: 1 | -1 = v === 0 ? (Math.random() < 0.5 ? -1 : 1) : v === 1 ? -1 : 1;
      setSprint({ fromX: vxOf(v), fromY: vyOf(v), dir });
      sfxSteps();
    });
    after(4700, () => setSysModal(true));
    after(8500, () => setSysModal(false));
    after(6200, () => {
      setPuff(true);
      sfxPoof();
    });
    after(6600, () => {
      setQueenGone(true);
      setPuff(false);
    });
    after(8200, () => {
      setSysModal(false);
      setPhase("select");
      setTicker(SELECT_TICKER_1);
      after(3200, () => setTicker(SELECT_TICKER_2));
    });
  };

  const startShuffle = () => {
    setPhase("shuffle");
    setTicker(SHUFFLE_TICKERS[0]);
    let swaps = 0;
    const step = () => {
      swaps += 1;
      swapTwo();
      if (swaps < 9) {
        if (swaps === 4) setTicker(SHUFFLE_TICKERS[1]);
        after(560, step);
      } else {
        after(450, () => {
          setPhase("stopped");
          setTicker("The Knights have stopped. Choose your discount… 👀");
          after(2400, () => {
            setTicker("Go on… tap the lucky Knight.");
            after(1000, runEscape);
          });
        });
      }
    };
    after(250, step);
  };

  /* Act I: pieces arrive, chits unfold above them, fold again and slip inside. */
  useEffect(() => {
    after(400, () => {
      setPhase("chits");
      setTicker("Three identical Knights. Three secret chits…");
    });
    after(1100, () => {
      setChitState("shown");
      sfxPop();
    });
    after(3500, () => {
      setChitState("folding");
      sfxClatter();
    });
    after(4250, () => {
      setChitState("gone");
      setTicker("Your fate is sealed inside the pieces.");
    });
    after(5700, startShuffle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPick = (id: PieceId) => {
    if (phase !== "select") return;
    setPicked(id);
    setPhase("won");
    if (id === "knight") {
      setWonAmount(200);
      setConfetti(true);
      playChorus();
      setTicker("A worthy move — ₹200 OFF is yours!");
    } else {
      setWonAmount(100);
      setTicker("₹100 OFF… hold on a second.");
      after(2600, () => {
        setWonAmount(200);
        setUpgradeMsg(pick(UPGRADE_QUOTES));
        setConfetti(true);
        playChorus();
        setTicker("Upgraded to ₹200 OFF!");
      });
    }
  };

  const finish = () => onDone(wonAmount);

  const queenVisible = !queenGone && phase !== "select" && phase !== "won";

  const positionFor = (id: PieceId): { x: number; y: number; opacity: number; z: number } => {
    const v = slots[id];
    if (id === "queen") {
      return { x: vxOf(v), y: vyOf(v), opacity: 1, z: sprint ? 30 : v === 0 ? 1 : 2 };
    }
    if (phase === "select" || phase === "won") {
      const rest = (["knight", "rook"] as PieceId[]).sort((a, b) => slots[a] - slots[b]);
      const idx = rest.indexOf(id);
      return {
        x: idx === 0 ? -spread : spread,
        y: bottomY,
        opacity: phase === "won" && picked !== id ? 0 : 1,
        z: idx === 0 ? 2 : 3,
      };
    }
    return { x: vxOf(v), y: vyOf(v), opacity: 1, z: v === 0 ? 1 : 2 };
  };

  const chitFor = (id: PieceId): ChitState => {
    if (phase === "won") return picked === id ? "shown" : "hidden";
    return chitState;
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] flex flex-col bg-background/95 backdrop-blur-md"
    >
      <button
        onClick={onClose}
        aria-label="Close the gambit"
        className="absolute right-3 top-3 z-50 rounded-full border border-border p-2 text-muted-foreground hover:text-foreground"
      >
        <X size={16} />
      </button>

      {/* Ticker */}
      <div className="flex min-h-[3.5rem] items-center justify-center px-6 pt-5">
        <AnimatePresence mode="wait">
          <motion.p
            key={ticker}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="text-center font-display text-lg text-gold"
          >
            {ticker}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Stage — everything stays inside this measured box */}
      <div ref={stageRef} className="relative mx-auto w-full max-w-xl flex-1 overflow-hidden px-2">
        {/* Smoke puff at the edge where the Queen bolts */}
        {puff && !queenGone && sprint && (
          <div className="absolute z-30" style={{ bottom: "16%", [sprint.dir < 0 ? "left" : "right"]: "4%" }}>
            {[0, 1, 2, 3].map((i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0.8, scale: 0.4, x: 0, y: 0 }}
                animate={{
                  opacity: 0,
                  scale: 2.2,
                  x: sprint.dir * (20 + i * 14),
                  y: -10 - i * 8,
                }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className="absolute h-10 w-10 rounded-full bg-neutral-400/60"
              />
            ))}
          </div>
        )}

        {queenVisible && (
          <QueenPiece
            key={sprint ? "sprint" : "idle"}
            slots={slots}
            spread={spread}
            topY={topY}
            bottomY={bottomY}
            pieceW={pieceW}
            pieceH={pieceH}
            z={sprint ? 30 : slots.queen === 0 ? 1 : 2}
            chit={chitFor("queen")}
            limbs={limbs}
            bubble={bubble}
            tremble={phase === "escape" && !limbs}
            sprint={sprint}
            exitX={exitX}
          />
        )}

        <KnightPiece
          position={positionFor("knight")}
          pieceW={pieceW}
          pieceH={pieceH}
          chit={chitFor("knight")}
          label={phase === "won" && picked === "knight" ? PIECE_LABEL.knight : null}
          glow={phase === "select"}
          onPick={() => onPick("knight")}
          interactive={phase === "select"}
        />

        <RookPiece
          position={positionFor("rook")}
          pieceW={pieceW}
          pieceH={pieceH}
          chit={chitFor("rook")}
          label={phase === "won" && picked === "rook" ? PIECE_LABEL.rook : null}
          onPick={() => onPick("rook")}
          interactive={phase === "select"}
        />

        {/* Fake system notification */}
        <AnimatePresence>
          {sysModal && (
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="absolute left-1/2 top-4 z-40 w-[19rem] max-w-[94vw] -translate-x-1/2 overflow-hidden rounded-lg border border-neutral-300 bg-neutral-100 text-black shadow-2xl"
            >
              <div className="flex items-center justify-between bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white">
                <span>⚠ {SYSTEM_MODAL.title}</span>
                <span className="font-normal opacity-80">{SYSTEM_MODAL.app}</span>
              </div>
              <div className="px-4 py-3 text-sm">
                {SYSTEM_MODAL.body}
                <div className="mt-1 text-xs text-neutral-600">{SYSTEM_MODAL.reason}</div>
              </div>
              <div className="flex justify-end px-4 pb-3">
                <button
                  onClick={() => setSysModal(false)}
                  className="rounded border border-neutral-300 bg-neutral-200 px-3 py-1 text-xs font-medium hover:bg-neutral-300"
                >
                  OK
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Win overlay */}
        <AnimatePresence>
          {phase === "won" && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-0 z-40 flex flex-col items-center justify-center"
            >
              {confetti && <Confetti />}
              <motion.div
                initial={{ scale: 0.6, rotate: -4 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 220, damping: 12 }}
                className="rounded-2xl border-2 border-gold bg-card px-8 py-6 text-center shadow-[0_0_60px_rgba(212,175,55,0.35)]"
              >
                <div className="text-[10px] uppercase tracking-[0.3em] text-gold">Gambit Bonus Claimed</div>
                <motion.div
                  key={wonAmount}
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="mt-1 font-display text-5xl font-semibold text-gold"
                >
                  −₹{wonAmount}
                </motion.div>
                <div className="mt-1 text-sm text-muted-foreground">₹200 OFF your entry fee</div>
                {upgradeMsg && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="mx-auto mt-3 max-w-xs text-xs text-gold"
                  >
                    {upgradeMsg}
                  </motion.div>
                )}
              </motion.div>
              <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                onClick={finish}
                className="mt-6 rounded-lg bg-gold px-6 py-3 text-sm font-semibold text-gold-foreground hover:opacity-90"
              >
                Continue — ₹200 OFF applied
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="pb-7 pt-2 text-center text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
        Grandmaster's Gambit · 64 Squares Society
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared piece scaffolding                                            */
/* ------------------------------------------------------------------ */

type Position = { x: number; y: number; opacity: number; z: number };

function PieceStage({
  position,
  pieceW,
  pieceH,
  interactive,
  onClick,
  children,
  whileHover,
}: {
  position: Position;
  pieceW: number;
  pieceH: number;
  interactive?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  whileHover?: { scale: number };
}) {
  return (
    <motion.div
      animate={{ x: position.x, y: position.y, opacity: position.opacity }}
      transition={{ type: "spring", stiffness: 120, damping: 16 }}
      style={{
        zIndex: position.z,
        width: pieceW,
        height: pieceH,
        left: "50%",
        top: "50%",
        marginLeft: -pieceW / 2,
        marginTop: -pieceH / 2,
      }}
      className={`absolute ${interactive ? "cursor-pointer" : "cursor-default"}`}
      onClick={interactive ? onClick : undefined}
      whileHover={interactive ? whileHover : undefined}
      whileTap={interactive ? { scale: 0.95 } : undefined}
      role={interactive ? "button" : undefined}
      aria-label={interactive ? "Pick this piece" : undefined}
    >
      {children}
    </motion.div>
  );
}

function Chit({ state, text }: { state: ChitState; text: string }) {
  return (
    <AnimatePresence>
      {state !== "hidden" && state !== "gone" && (
        <motion.div
          initial={{ opacity: 0, x: "-50%", y: 40, rotate: -10, scale: 0.8 }}
          animate={
            state === "folding"
              ? { opacity: 0, x: "-50%", y: 30, scale: 0.45, rotateX: 82, rotate: 0 }
              : { opacity: 1, x: "-50%", y: 0, rotate: -3, scale: 1 }
          }
          exit={{ opacity: 0, x: "-50%", y: 24, scale: 0.5, transition: { duration: 0.25 } }}
          transition={
            state === "folding"
              ? { duration: 0.65, ease: "easeIn" }
              : { type: "spring", stiffness: 320, damping: 20 }
          }
          style={{ bottom: "100%", marginBottom: 8, transformOrigin: "bottom center" }}
          className="absolute left-1/2 z-20 whitespace-nowrap rounded-[3px] border border-[#c9b27a] bg-[#f7f1e3] px-2.5 py-1 text-[11px] font-bold text-[#1A1424] shadow-lg"
        >
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function LabelPlate({ text }: { text: string | null }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.div
          initial={{ opacity: 0, x: "-50%", y: 8 }}
          animate={{ opacity: 1, x: "-50%", y: 0 }}
          exit={{ opacity: 0, x: "-50%" }}
          style={{ top: "100%", marginTop: 6 }}
          className="absolute left-1/2 z-20 whitespace-nowrap rounded-full border border-gold/50 bg-card px-3 py-1 text-[11px] font-semibold text-gold"
        >
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* The three pieces                                                    */
/* ------------------------------------------------------------------ */

/* Queen — the 64% decoy: velvet wine silhouette, five-point gold crown, ruby. */
function QueenPiece({
  slots,
  spread,
  topY,
  bottomY,
  pieceW,
  pieceH,
  z,
  chit,
  limbs,
  bubble,
  tremble,
  sprint,
  exitX,
}: {
  slots: Slots;
  spread: number;
  topY: number;
  bottomY: number;
  pieceW: number;
  pieceH: number;
  z: number;
  chit: ChitState;
  limbs: boolean;
  bubble: string | null;
  tremble: boolean;
  sprint: { fromX: number; fromY: number; dir: 1 | -1 } | null;
  exitX: (dir: 1 | -1) => number;
}) {
  const idleX = [0, -spread, spread][slots.queen];
  const idleY = slots.queen === 0 ? topY : bottomY;
  const running = Boolean(sprint);

  return (
    <motion.div
      key={sprint ? "sprint" : "idle"}
      initial={sprint ? { x: sprint.fromX, y: sprint.fromY, opacity: 1 } : false}
      animate={
        sprint
          ? {
              x: [sprint.fromX, sprint.fromX, exitX(sprint.dir)],
              y: [sprint.fromY, bottomY, bottomY],
              opacity: 1,
              rotate: [0, -5, 4, 0],
            }
          : { x: idleX, y: idleY, opacity: 1 }
      }
      transition={
        sprint
          ? { duration: 1.9, times: [0, 0.22, 1], ease: "easeIn", rotate: { duration: 1.9 } }
          : { type: "spring", stiffness: 120, damping: 16 }
      }
      style={{
        zIndex: z,
        width: pieceW,
        height: pieceH,
        left: "50%",
        top: "50%",
        marginLeft: -pieceW / 2,
        marginTop: -pieceH / 2,
      }}
      className="absolute"
    >
      {/* Speech bubble — clamped above the piece, always inside the stage */}
      <AnimatePresence>
        {bubble && (
          <motion.div
            initial={{ opacity: 0, x: "-50%", y: 8, scale: 0.85 }}
            animate={{ opacity: 1, x: "-50%", y: 0, scale: 1 }}
            exit={{ opacity: 0, x: "-50%", y: -6 }}
            style={{ bottom: "100%", marginBottom: 34 }}
            className="absolute left-1/2 z-30 w-48 max-w-[70vw] rounded-xl bg-white px-3 py-2 text-center text-[11px] font-medium text-black shadow-xl"
          >
            {bubble}
            <div className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white" />
          </motion.div>
        )}
      </AnimatePresence>

      <Chit state={chit} text="64% OFF" />

      {/* Cartoon limbs — arms and running legs */}
      <AnimatePresence>
        {limbs && (
          <>
            <motion.div
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1, rotate: running ? [-38, 34] : -24 }}
              transition={{ rotate: running ? { duration: 0.16, repeat: Infinity, repeatType: "mirror" } : undefined }}
              style={{ left: -12, top: pieceH * 0.42 }}
              className="absolute z-0 h-9 w-1.5 origin-top rounded-full bg-[#f3e2c7]"
            >
              <div className="absolute -right-2 top-7 h-3.5 w-3.5 rounded-full border border-black/10 bg-[#f3e2c7]" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1, rotate: running ? [34, -38] : 24 }}
              transition={{ rotate: running ? { duration: 0.16, repeat: Infinity, repeatType: "mirror" } : undefined }}
              style={{ right: -12, top: pieceH * 0.42 }}
              className="absolute z-0 h-9 w-1.5 origin-top rounded-full bg-[#f3e2c7]"
            >
              <div className="absolute -left-2 top-7 h-3.5 w-3.5 rounded-full border border-black/10 bg-[#f3e2c7]" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, rotate: running ? [26, -30] : 14 }}
              transition={{ rotate: running ? { duration: 0.15, repeat: Infinity, repeatType: "mirror" } : undefined }}
              style={{ left: pieceW * 0.28, bottom: -14 }}
              className="absolute z-0 h-8 w-1.5 origin-top rounded-full bg-[#f3e2c7]"
            >
              <div className="absolute -left-2 top-6 h-2.5 w-5 rounded-full bg-[#1A1424]" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, rotate: running ? [-30, 26] : -10 }}
              transition={{ rotate: running ? { duration: 0.15, repeat: Infinity, repeatType: "mirror" } : undefined }}
              style={{ right: pieceW * 0.28, bottom: -14 }}
              className="absolute z-0 h-8 w-1.5 origin-top rounded-full bg-[#f3e2c7]"
            >
              <div className="absolute -right-2 top-6 h-2.5 w-5 rounded-full bg-[#1A1424]" />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Sweat drop while trembling */}
      {tremble && (
        <motion.div
          animate={{ y: [0, 10, 14], opacity: [0, 1, 0] }}
          transition={{ duration: 0.9, repeat: Infinity }}
          style={{ right: 2, top: pieceH * 0.2 }}
          className="absolute z-30 h-2.5 w-2 rounded-full border-b-2 border-l-2 border-sky-300"
        />
      )}

      <motion.svg
        viewBox="0 0 120 170"
        className="h-full w-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]"
        animate={tremble ? { rotate: [-3, 3, -3, 3, 0] } : running ? { rotate: [4, -2] } : { rotate: 0 }}
        transition={
          tremble
            ? { duration: 0.5, repeat: Infinity }
            : running
              ? { duration: 0.3, repeat: Infinity, repeatType: "mirror" }
              : undefined
        }
        style={{ transformOrigin: "50% 90%" }}
      >
        <KnightArt uid="q" />
      </motion.svg>
    </motion.div>
  );
}

/* Knight — the ₹200 hero: faceted obsidian with brushed-gold edges, official crest. */
function KnightPiece({
  position,
  pieceW,
  pieceH,
  chit,
  label,
  glow,
  onPick,
  interactive,
}: {
  position: Position;
  pieceW: number;
  pieceH: number;
  chit: ChitState;
  label: string | null;
  glow: boolean;
  onPick: () => void;
  interactive: boolean;
}) {
  return (
    <PieceStage position={position} pieceW={pieceW} pieceH={pieceH} interactive={interactive} onClick={onPick} whileHover={{ scale: 1.09 }}>
      <Chit state={chit} text="₹200 OFF" />
      <LabelPlate text={label} />
      <motion.svg
        viewBox="0 0 120 170"
        className="h-full w-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]"
        style={{ filter: glow || interactive ? "drop-shadow(0 0 14px rgba(212,175,55,0.75))" : undefined }}
        animate={interactive ? { y: [0, -6, 0] } : { y: 0 }}
        transition={{ duration: 1.4, repeat: interactive ? Infinity : 0 }}
      >
        <KnightArt uid="k" />
      </motion.svg>
    </PieceStage>
  );
}

/* Rook — ₹100: granite battlement with a wax seal. */
function RookPiece({
  position,
  pieceW,
  pieceH,
  chit,
  label,
  onPick,
  interactive,
}: {
  position: Position;
  pieceW: number;
  pieceH: number;
  chit: ChitState;
  label: string | null;
  onPick: () => void;
  interactive: boolean;
}) {
  return (
    <PieceStage position={position} pieceW={pieceW} pieceH={pieceH} interactive={interactive} onClick={onPick} whileHover={{ scale: 1.09 }}>
      <Chit state={chit} text="₹100 OFF" />
      <LabelPlate text={label} />
      <motion.svg
        viewBox="0 0 120 170"
        className="h-full w-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]"
        style={{ filter: interactive ? "drop-shadow(0 0 14px rgba(212,175,55,0.75))" : undefined }}
        animate={interactive ? { y: [0, -6, 0] } : { y: 0 }}
        transition={{ duration: 1.4, repeat: interactive ? Infinity : 0 }}
      >
        <KnightArt uid="r" />
      </motion.svg>
    </PieceStage>
  );
}

/* ------------------------------------------------------------------ */
/* Confetti                                                            */
/* ------------------------------------------------------------------ */

function Confetti({ n = 44 }: { n?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: n }, () => ({
        x: (Math.random() - 0.5) * 460,
        y: 260 + Math.random() * 320,
        r: Math.random() * 720 - 360,
        delay: Math.random() * 0.35,
        dur: 1.4 + Math.random() * 0.9,
        s: 5 + Math.random() * 7,
        c: pick(CONFETTI_COLORS),
      })),
    [n],
  );
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y, opacity: 0, rotate: p.r }}
          transition={{ duration: p.dur, delay: p.delay, ease: "easeIn" }}
          className="absolute left-1/2 top-1/3"
          style={{ width: p.s, height: p.s * 0.45, background: p.c, borderRadius: 2 }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Soft anthem chorus when ₹200 OFF is revealed                         */
/* ------------------------------------------------------------------ */

const CHORUS_START = 87;
const CHORUS_VOLUME = 0.3;
const CHORUS_PLAYBACK_RATE = 0.9;
const CHORUS_FADE_IN_MS = 1800;
const CHORUS_FADE_OUT_START_MS = 18000;
const CHORUS_FADE_OUT_MS = 4000;
let chorusAudio: HTMLAudioElement | null = null;
let chorusFadeTimeout: number | null = null;
let chorusAnimation: number | null = null;

function playChorus() {
  stopChorus();
  // Pause the site anthem player so the two don't overlap.
  document.querySelectorAll("audio").forEach((a) => a.pause());
  const a = new Audio(anthemAsset.url);
  a.volume = 0;
  a.playbackRate = CHORUS_PLAYBACK_RATE;
  chorusAudio = a;
  const start = () => {
    if (chorusAudio !== a) return;
    a.currentTime = CHORUS_START;
    void a.play().then(() => {
      const fadeInStarted = performance.now();
      const fadeIn = (now: number) => {
        if (chorusAudio !== a) return;
        const progress = Math.min(1, (now - fadeInStarted) / CHORUS_FADE_IN_MS);
        a.volume = CHORUS_VOLUME * progress;
        if (progress < 1) chorusAnimation = window.requestAnimationFrame(fadeIn);
      };
      chorusAnimation = window.requestAnimationFrame(fadeIn);

      chorusFadeTimeout = window.setTimeout(() => {
        if (chorusAudio !== a) return;
        const fadeOutStarted = performance.now();
        const startVolume = a.volume;
        const fadeOut = (now: number) => {
          if (chorusAudio !== a) return;
          const progress = Math.min(1, (now - fadeOutStarted) / CHORUS_FADE_OUT_MS);
          a.volume = startVolume * (1 - progress);
          if (progress < 1) chorusAnimation = window.requestAnimationFrame(fadeOut);
          else stopChorus();
        };
        chorusAnimation = window.requestAnimationFrame(fadeOut);
      }, CHORUS_FADE_OUT_START_MS);
    }).catch(() => stopChorus());
  };
  if (a.readyState >= 1) start();
  else a.addEventListener("loadedmetadata", start, { once: true });
}

function stopChorus() {
  if (chorusFadeTimeout !== null) window.clearTimeout(chorusFadeTimeout);
  if (chorusAnimation !== null) window.cancelAnimationFrame(chorusAnimation);
  chorusFadeTimeout = null;
  chorusAnimation = null;
  if (chorusAudio) {
    chorusAudio.pause();
    chorusAudio = null;
  }
}

/* One identical Knight for all three pieces — faceted wine & gold, inspired by the logo crest. */
function KnightArt({ uid }: { uid: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`kn-wine-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9a3d48" />
          <stop offset="0.5" stopColor="#722F37" />
          <stop offset="1" stopColor="#431a20" />
        </linearGradient>
        <linearGradient id={`kn-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F5E7A3" />
          <stop offset="0.5" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#9c7a1e" />
        </linearGradient>
      </defs>
      <rect x="18" y="156" width="84" height="9" rx="3" fill={`url(#kn-gold-${uid})`} />
      <rect x="24" y="146" width="72" height="12" rx="3" fill="#2a1a22" stroke="#D4AF37" strokeWidth="1.4" />
      <path
        d="M32 146 L37 120 C39 108 45 99 53 93 L47 87 C37 85 27 79 24 71 L22 63 C22 58 26 56 31 57 L41 60 L45 53 C47 44 53 37 60 33 L63 20 L70 30 C82 31 93 41 97 57 C101 74 99 94 95 112 L91 146 Z"
        fill={`url(#kn-wine-${uid})`}
        stroke="#D4AF37"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M60 33 L70 30 L68 50 L50 47 Z" fill={`url(#kn-gold-${uid})`} opacity="0.9" />
      <path d="M45 53 L68 50 L58 72 Z" fill={`url(#kn-gold-${uid})`} opacity="0.75" />
      <path d="M24 71 L41 60 L47 87 Z" fill={`url(#kn-gold-${uid})`} opacity="0.55" />
      <path d="M68 50 L84 44 L80 76 L58 72 Z" fill="#5a222b" opacity="0.8" />
      <path d="M58 72 L80 76 L72 104 L53 93 Z" fill={`url(#kn-gold-${uid})`} opacity="0.45" />
      <path d="M80 76 L97 70 L95 112 L72 104 Z" fill="#431a20" opacity="0.7" />
      <path d="M53 93 L72 104 L66 146 L37 146 L37 120 Z" fill="#8B323C" opacity="0.6" />
      <path d="M72 104 L95 112 L91 146 L66 146 Z" fill={`url(#kn-gold-${uid})`} opacity="0.35" />
      <path d="M70 30 L84 44 L97 70" fill="none" stroke="#F5E7A3" strokeWidth="1.4" opacity="0.8" />
      <circle cx="55" cy="47" r="2.8" fill="#1A1424" stroke="#F5E7A3" strokeWidth="0.8" />
      <circle cx="29" cy="64" r="1.6" fill="#1A1424" />
    </>
  );
}
