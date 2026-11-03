import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Dices, Sparkles, X } from "lucide-react";
import logo from "@/assets/logo-final.png.asset.json";
import {
  ESCAPE_QUOTES,
  ESCAPE_TICKER,
  SELECT_TICKER_1,
  SELECT_TICKER_2,
  SHUFFLE_TICKERS,
  SYSTEM_MODAL,
  UPGRADE_QUOTES,
  clearGambit,
  pick,
  readGambitStatus,
  saveGambitDiscount,
  saveGambitStatus,
  type GambitStatus,
} from "@/lib/gambit";
import {
  sfxBoing,
  sfxClatter,
  sfxFanfare,
  sfxPoof,
  sfxPop,
  sfxSteps,
  sfxWhistle,
} from "@/lib/gambit-sfx";

type Phase = "reveal" | "shuffle" | "escape" | "select" | "won";
type BoxId = "queen" | "knight" | "rook";
type Slots = Record<BoxId, number>;

const SLOT_X = [-100, 0, 100];
const SELECT_X = [-72, 72];
const BOX_LABEL: Record<BoxId, string> = { queen: "64% OFF", knight: "₹200 OFF", rook: "₹100 OFF" };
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
        className="fixed bottom-6 right-4 z-40 rounded-full border border-gold/60 bg-card/95 px-4 py-2 text-xs font-semibold text-gold shadow-lg backdrop-blur hover:opacity-90"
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
  const [phase, setPhase] = useState<Phase>("reveal");
  const [slots, setSlots] = useState<Slots>({ queen: 0, knight: 1, rook: 2 });
  const [chits, setChits] = useState(false);
  const [ticker, setTicker] = useState("Three gifts. One Queen. Choose wisely…");
  const [limbs, setLimbs] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [sprinting, setSprinting] = useState(false);
  const [queenStart, setQueenStart] = useState(0);
  const [queenDir, setQueenDir] = useState(1);
  const [sysModal, setSysModal] = useState(false);
  const [puff, setPuff] = useState(false);
  const [queenGone, setQueenGone] = useState(false);
  const [picked, setPicked] = useState<BoxId | null>(null);
  const [wonAmount, setWonAmount] = useState(0);
  const [upgradeMsg, setUpgradeMsg] = useState<string | null>(null);
  const [confetti, setConfetti] = useState(false);

  const timers = useRef<number[]>([]);
  const after = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => {
    const stash = timers.current;
    return () => stash.forEach((t) => clearTimeout(t));
  }, []);

  const swapTwo = () => {
    setSlots((s) => {
      const ids: BoxId[] = ["queen", "knight", "rook"];
      const a = ids[Math.floor(Math.random() * 3)];
      let b = ids[Math.floor(Math.random() * 3)];
      while (b === a) b = ids[Math.floor(Math.random() * 3)];
      return { ...s, [a]: s[b], [b]: s[a] };
    });
    sfxClatter();
  };

  const startShuffle = () => {
    setPhase("shuffle");
    setTicker(SHUFFLE_TICKERS[0]);
    let swaps = 0;
    const step = () => {
      swaps += 1;
      swapTwo();
      if (swaps < 7) after(370, step);
      else {
        after(450, () => {
          setPhase("escape");
          runEscape();
        });
      }
    };
    after(800, step);
    after(1900, () => setTicker(SHUFFLE_TICKERS[1]));
  };

  const runEscape = () => {
    setTicker(ESCAPE_TICKER);
    after(900, () => {
      setLimbs(true);
      sfxBoing();
    });
    after(1600, () => {
      setBubble(pick(ESCAPE_QUOTES));
      sfxWhistle();
    });
    after(2800, () => {
      setSlots((s) => {
        setQueenStart(SLOT_X[s.queen]);
        setQueenDir(SLOT_X[s.queen] <= 0 ? -1 : 1);
        return s;
      });
      setSprinting(true);
      setBubble(null);
      sfxSteps();
    });
    after(3500, () => setSysModal(true));
    after(4600, () => {
      setSysModal(false);
      setPuff(true);
      sfxPoof();
      after(350, () => setQueenGone(true));
    });
    after(5300, () => {
      setPhase("select");
      setTicker(SELECT_TICKER_1);
      after(1700, () => setTicker(SELECT_TICKER_2));
    });
  };

  // Reveal choreography: lids open, chits show, lids snap, shuffle begins.
  useEffect(() => {
    after(500, () => {
      setChits(true);
      sfxPop();
    });
    after(1900, () => {
      setChits(false);
      sfxClatter();
    });
    after(2600, startShuffle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPick = (id: BoxId) => {
    if (phase !== "select") return;
    setPicked(id);
    setPhase("won");
    if (id === "knight") {
      setWonAmount(200);
      setConfetti(true);
      sfxFanfare();
      setTicker("A worthy move — ₹200 OFF is yours!");
    } else {
      setWonAmount(100);
      setTicker("₹100 OFF… hold on a second.");
      after(1500, () => {
        setWonAmount(200);
        setUpgradeMsg(pick(UPGRADE_QUOTES));
        setConfetti(true);
        sfxFanfare();
        setTicker("Upgraded to ₹200 OFF!");
      });
    }
  };

  const finish = () => onDone(wonAmount);

  const boxX = (id: BoxId): number => {
    if (phase === "select" || phase === "won") {
      if (id === "queen") return queenDir * 900;
      const rest = (["knight", "rook"] as BoxId[]).sort((a, b) => slots[a] - slots[b]);
      return SELECT_X[rest.indexOf(id)];
    }
    if (id === "queen" && sprinting) return queenDir * 900;
    return SLOT_X[slots[id]];
  };

  const boxOpacity = (id: BoxId): number => {
    if (queenGone && id === "queen") return 0;
    if (phase === "won") return id === picked ? 1 : 0;
    return 1;
  };

  const queen = phase !== "won" && !queenGone;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[80] flex flex-col bg-background/95 backdrop-blur-md"
    >
      <button
        onClick={() => {
          clearGambitPlay();
          onClose();
        }}
        aria-label="Close the gambit"
        className="absolute right-3 top-3 z-50 rounded-full border border-border p-2 text-muted-foreground hover:text-foreground"
      >
        <X size={16} />
      </button>

      {/* Ticker */}
      <div className="flex min-h-[3.5rem] items-center justify-center px-6 pt-6">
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

      {/* Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4">
        {puff && !queenGone && (
          <div className="absolute z-30" style={{ left: queenDir < 0 ? "4%" : "96%" }}>
            {[0, 1, 2, 3].map((i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0.8, scale: 0.4, x: 0, y: 0 }}
                animate={{ opacity: 0, scale: 2.2, x: queenDir * (20 + i * 14), y: -10 - i * 8 }}
                transition={{ duration: 0.5, delay: i * 0.05 }}
                className="absolute h-10 w-10 rounded-full bg-neutral-400/60"
              />
            ))}
          </div>
        )}

        <div className="relative flex items-center justify-center">
          {(queen || (!queenGone && phase !== "select")) && <QueenBox
            x={boxX("queen")}
            opacity={boxOpacity("queen")}
            chit={chits}
            limbs={limbs}
            bubble={bubble}
            tremble={phase === "escape" && !limbs}
            sprinting={sprinting}
          />}
          <KnightBox
            x={boxX("knight")}
            opacity={boxOpacity("knight")}
            chit={chits || (phase === "won" && picked === "knight")}
            label={phase === "select" || phase === "won" ? BOX_LABEL.knight : null}
            onPick={() => onPick("knight")}
            interactive={phase === "select"}
          />
          <RookBox
            x={boxX("rook")}
            opacity={boxOpacity("rook")}
            chit={chits || (phase === "won" && picked === "rook")}
            label={phase === "select" || phase === "won" ? BOX_LABEL.rook : null}
            onPick={() => onPick("rook")}
            interactive={phase === "select"}
          />
        </div>

        {/* Fake system notification */}
        <AnimatePresence>
          {sysModal && (
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="absolute left-1/2 top-6 z-40 w-[19rem] max-w-[92vw] -translate-x-1/2 overflow-hidden rounded-lg border border-neutral-300 bg-neutral-100 text-black shadow-2xl"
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
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 max-w-xs text-xs text-gold">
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

      <div className="pb-8 text-center text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
        Grandmaster's Gambit · 64 Squares Society
      </div>
    </motion.div>
  );
}

/** Escape hatch if the participant closes mid-game: nothing is claimed. */
function clearGambitPlay() {
  /* Closing mid-game keeps the game unplayed — the card reappears. */
}

/* ------------------------------------------------------------------ */
/* Gift boxes                                                          */
/* ------------------------------------------------------------------ */

function BoxShell({
  x,
  opacity,
  children,
  interactive,
  onClick,
  z = 1,
}: {
  x: number;
  opacity: number;
  children: React.ReactNode;
  interactive?: boolean;
  onClick?: () => void;
  z?: number;
}) {
  return (
    <motion.button
      type="button"
      onClick={interactive ? onClick : undefined}
      animate={{ x, opacity }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      style={{ zIndex: z }}
      className={`relative mx-2 h-40 w-24 shrink-0 cursor-default outline-none sm:h-44 sm:w-28 ${
        interactive ? "cursor-pointer" : ""
      }`}
      whileHover={interactive ? { scale: 1.07 } : undefined}
      whileTap={interactive ? { scale: 0.96 } : undefined}
    >
      {children}
    </motion.button>
  );
}

function Chit({ show, text }: { show: boolean; text: string }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.7 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 18, scale: 0.7 }}
          transition={{ type: "spring", stiffness: 380, damping: 20 }}
          className="absolute -top-7 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-gold/70 bg-[#f7f1e3] px-2.5 py-1 text-[11px] font-bold text-[#1A1424] shadow-lg"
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
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="absolute -bottom-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-gold/50 bg-card px-3 py-1 text-[11px] font-semibold text-gold"
        >
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* Queen — the 64% decoy: velvet wine, five-point gold crown, ruby jewel. */
function QueenBox({
  x,
  opacity,
  chit,
  limbs,
  bubble,
  tremble,
  sprinting,
}: {
  x: number;
  opacity: number;
  chit: boolean;
  limbs: boolean;
  bubble: string | null;
  tremble: boolean;
  sprinting: boolean;
}) {
  return (
    <BoxShell x={x} opacity={opacity} z={sprinting ? 30 : 2}>
      {/* Speech bubble */}
      <AnimatePresence>
        {bubble && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            className="absolute -top-24 left-1/2 z-30 w-44 -translate-x-1/2 rounded-xl bg-white px-3 py-2 text-center text-[11px] font-medium text-black shadow-xl"
          >
            {bubble}
            <div className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white" />
          </motion.div>
        )}
      </AnimatePresence>

      <Chit show={chit} text="64% OFF" />

      {/* Cartoon limbs */}
      <AnimatePresence>
        {limbs && (
          <>
            <motion.div
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1, rotate: sprinting ? [-30, 30] : -24 }}
              transition={{ rotate: sprinting ? { duration: 0.16, repeat: Infinity, repeatType: "mirror" } : undefined }}
              className="absolute left-[-14px] top-14 z-0 h-8 w-1.5 origin-top rounded-full bg-[#f3e2c7]"
            >
              <div className="absolute -right-2 top-6 h-3.5 w-3.5 rounded-full border border-black/10 bg-[#f3e2c7]" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 1, scale: 1, rotate: sprinting ? [30, -30] : 24 }}
              transition={{ rotate: sprinting ? { duration: 0.16, repeat: Infinity, repeatType: "mirror" } : undefined }}
              className="absolute right-[-14px] top-14 z-0 h-8 w-1.5 origin-top rounded-full bg-[#f3e2c7]"
            >
              <div className="absolute -left-2 top-6 h-3.5 w-3.5 rounded-full border border-black/10 bg-[#f3e2c7]" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, rotate: sprinting ? [24, -28] : 14 }}
              transition={{ rotate: sprinting ? { duration: 0.15, repeat: Infinity, repeatType: "mirror" } : undefined }}
              className="absolute -bottom-5 left-6 z-0 h-7 w-1.5 origin-top rounded-full bg-[#f3e2c7]"
            >
              <div className="absolute -left-2 top-5 h-2.5 w-5 rounded-full bg-[#1A1424]" />
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0, rotate: sprinting ? [-28, 24] : -10 }}
              transition={{ rotate: sprinting ? { duration: 0.15, repeat: Infinity, repeatType: "mirror" } : undefined }}
              className="absolute -bottom-5 right-6 z-0 h-7 w-1.5 origin-top rounded-full bg-[#f3e2c7]"
            >
              <div className="absolute -right-2 top-5 h-2.5 w-5 rounded-full bg-[#1A1424]" />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Sweat drop while trembling */}
      {tremble && (
        <motion.div
          animate={{ y: [0, 10, 14], opacity: [0, 1, 0] }}
          transition={{ duration: 0.9, repeat: Infinity }}
          className="absolute -right-1 top-8 z-30 h-2.5 w-2 rounded-full border-b-2 border-l-2 border-sky-300"
        />
      )}

      <motion.svg
        viewBox="0 0 120 150"
        className="h-full w-full drop-shadow-xl"
        animate={tremble ? { rotate: [-3, 3, -3, 3, 0] } : { rotate: 0 }}
        transition={{ duration: 0.8 }}
      >
        <defs>
          <linearGradient id="gq-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#722F37" />
            <stop offset="1" stopColor="#481c23" />
          </linearGradient>
        </defs>
        <rect x="16" y="60" width="88" height="78" rx="10" fill="url(#gq-body)" stroke="#D4AF37" strokeWidth="2" />
        <rect x="24" y="70" width="72" height="10" rx="4" fill="#D4AF37" opacity="0.35" />
        <text x="60" y="106" textAnchor="middle" fontSize="13" fontWeight="700" fill="#F5E7A3" fontFamily="serif">
          ♛ 64%
        </text>
        <g>
          <path
            d="M22 60 L28 32 L41 50 L53 26 L60 46 L67 26 L79 50 L92 32 L98 60 Z"
            fill="#5a252d"
            stroke="#D4AF37"
            strokeWidth="2"
          />
          <circle cx="60" cy="45" r="4.5" fill="#e0115f" stroke="#D4AF37" strokeWidth="1.5" />
        </g>
      </motion.svg>
    </BoxShell>
  );
}

/* Knight — the ₹200 hero: obsidian facets, brushed-gold edges, official crest. */
function KnightBox({
  x,
  opacity,
  chit,
  label,
  onPick,
  interactive,
}: {
  x: number;
  opacity: number;
  chit: boolean;
  label: string | null;
  onPick: () => void;
  interactive: boolean;
}) {
  return (
    <BoxShell x={x} opacity={opacity} interactive={interactive} onClick={onPick} z={3}>
      <Chit show={chit} text="₹200 OFF" />
      <LabelPlate text={label} />
      <motion.svg
        viewBox="0 0 120 150"
        className="h-full w-full drop-shadow-[0_0_18px_rgba(212,175,55,0.35)]"
        animate={interactive ? { y: [0, -5, 0] } : { y: 0 }}
        transition={{ duration: 1.4, repeat: interactive ? Infinity : 0 }}
      >
        <defs>
          <linearGradient id="gk-body" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#241b31" />
            <stop offset="0.5" stopColor="#17121f" />
            <stop offset="1" stopColor="#0F0D15" />
          </linearGradient>
          <radialGradient id="gk-plate" cx="0.5" cy="0.45" r="0.6">
            <stop offset="0" stopColor="#fdf8ec" />
            <stop offset="1" stopColor="#e8d9b8" />
          </radialGradient>
        </defs>
        <polygon points="18,62 60,44 102,62 94,138 26,138" fill="url(#gk-body)" stroke="#D4AF37" strokeWidth="2" />
        <polygon points="18,62 60,30 102,62 60,50" fill="#2c2138" stroke="#D4AF37" strokeWidth="2" />
        <line x1="60" y1="50" x2="60" y2="136" stroke="#D4AF37" strokeWidth="1" opacity="0.4" />
        <line x1="18" y1="62" x2="94" y2="136" stroke="#D4AF37" strokeWidth="0.8" opacity="0.25" />
        <line x1="102" y1="62" x2="26" y2="136" stroke="#D4AF37" strokeWidth="0.8" opacity="0.25" />
        <circle cx="60" cy="96" r="27" fill="url(#gk-plate)" />
        <image href={logo.url} x="34" y="72" width="52" height="48" preserveAspectRatio="xMidYMid meet" />
      </motion.svg>
    </BoxShell>
  );
}

/* Rook — ₹100: granite battlement with a wax seal. */
function RookBox({
  x,
  opacity,
  chit,
  label,
  onPick,
  interactive,
}: {
  x: number;
  opacity: number;
  chit: boolean;
  label: string | null;
  onPick: () => void;
  interactive: boolean;
}) {
  return (
    <BoxShell x={x} opacity={opacity} interactive={interactive} onClick={onPick} z={2}>
      <Chit show={chit} text="₹100 OFF" />
      <LabelPlate text={label} />
      <svg viewBox="0 0 120 150" className="h-full w-full drop-shadow-xl">
        <defs>
          <linearGradient id="gr-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#767b84" />
            <stop offset="1" stopColor="#43474e" />
          </linearGradient>
        </defs>
        <path
          d="M18 62 L18 44 L32 44 L32 34 L46 34 L46 44 L60 44 L60 34 L74 34 L74 44 L88 44 L88 34 L102 34 L102 44 L102 62 Z"
          fill="#5a5e66"
          stroke="#D4AF37"
          strokeWidth="2"
        />
        <rect x="18" y="62" width="84" height="76" rx="6" fill="url(#gr-body)" stroke="#D4AF37" strokeWidth="2" />
        <line x1="18" y1="88" x2="102" y2="88" stroke="#3a3d43" strokeWidth="2" />
        <line x1="18" y1="112" x2="102" y2="112" stroke="#3a3d43" strokeWidth="2" />
        <circle cx="60" cy="100" r="13" fill="#7a1f2b" stroke="#5c1119" strokeWidth="2" />
        <text x="60" y="105" textAnchor="middle" fontSize="11" fontWeight="700" fill="#D4AF37" fontFamily="serif">
          64
        </text>
      </svg>
    </BoxShell>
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
