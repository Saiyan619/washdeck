import type { ReactNode } from 'react';
import { garments, pegs, type Garment } from '@/components/garments';

// The street at the top of the landing page, and the pieces the rest of the page reuses.
// Everything is drawn in flat colours from index.css.

const GROUND = 520;

type Hung = { garment: Garment; className: string };

const cloths = {
  amber: 'fill-requested-cloth stroke-requested',
  blue: 'fill-accepted-cloth stroke-accepted',
  violet: 'fill-in-progress-cloth stroke-in-progress',
  green: 'fill-ready-cloth stroke-ready',
  white: 'fill-card stroke-input',
};

// A sagging line between two points with garments spaced along it.
function Line({ from, to, sag, size = 1, hung }: { from: [number, number]; to: [number, number]; sag: number; size?: number; hung: Hung[] }) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  return (
    <>
      <path
        d={`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}`}
        className="fill-none stroke-foreground stroke-2"
      />
      {hung.map(({ garment, className }, index) => {
        const t = (index + 0.5) / hung.length;
        const x = x1 + (x2 - x1) * t - 24 * size;
        const y = y1 + (y2 - y1) * t + sag * 4 * t * (1 - t);
        return (
          <g key={index} transform={`translate(${x} ${y}) scale(${size})`}>
            <g
              className="origin-top [transform-box:fill-box] motion-safe:animate-swing"
              style={{ animationDelay: `${300 + index * 120}ms` }}
            >
              <g className={className} strokeWidth="1.5" strokeLinejoin="round">
                {garments[garment]}
              </g>
              {pegs}
            </g>
          </g>
        );
      })}
    </>
  );
}

function Awning({ x, y, width, stripes, className = 'fill-primary' }: { x: number; y: number; width: number; stripes: number; className?: string }) {
  const w = width / stripes;
  return (
    <>
      {Array.from({ length: stripes }, (_, i) => (
        <path
          key={i}
          d={`M${x + i * w} ${y}h${w}v30a${w / 2} ${w / 2} 0 0 1 ${-w} 0Z`}
          className={i % 2 === 0 ? className : 'fill-card'}
        />
      ))}
      <path d={`M${x} ${y}h${width}`} className="stroke-foreground stroke-3" />
    </>
  );
}

function Washer({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="50" height="62" rx="4" className="fill-card stroke-input" />
      <path d="M8 9h14M38 9h4" className="stroke-input stroke-3" strokeLinecap="round" />
      <circle cx="25" cy="37" r="18" className="fill-input" />
      <circle cx="25" cy="37" r="14" className="fill-accent" />
      <path d="M11.5 38c4-5 9-5 13.5-1s9 4 13.6 0A14 14 0 0 1 11.5 38Z" className="fill-primary" />
    </g>
  );
}

function Door({ x, height = 130 }: { x: number; height?: number }) {
  const y = GROUND - height;
  return (
    <>
      <rect x={x} y={y} width="62" height={height} className="fill-foreground" />
      <rect x={x + 7} y={y + 7} width="48" height={height - 14} className="fill-requested-tint" />
      <path d={`M${x + 13} ${y + height / 2}v18`} className="stroke-foreground stroke-4" strokeLinecap="round" />
      <rect x={x + 17} y={y + 26} width="30" height="16" rx="2" className="fill-primary" />
      <text x={x + 32} y={y + 38} textAnchor="middle" className="fill-card font-sans text-[10px] font-semibold">
        Open
      </text>
    </>
  );
}

// A lit shop window. What is inside goes on top.
function ShopWindow({ x, y, width, height, children }: { x: number; y: number; width: number; height: number; children: ReactNode }) {
  return (
    <>
      <rect x={x} y={y} width={width} height={height} className="fill-requested-tint" />
      {children}
      <rect x={x} y={y} width={width} height={height} className="fill-none stroke-foreground stroke-5" />
    </>
  );
}

function Rail({ x, y, width, hung }: { x: number; y: number; width: number; hung: Hung[] }) {
  const gap = width / hung.length;
  return (
    <>
      <path d={`M${x} ${y}h${width}`} className="stroke-foreground stroke-3" />
      {hung.map(({ garment, className }, index) => (
        <g key={index} transform={`translate(${x + gap * (index + 0.5) - 21} ${y + 2}) scale(.88)`}>
          <path d="M24 0v6" className="stroke-foreground stroke-2" />
          <g className={className} strokeWidth="1.5" strokeLinejoin="round">
            {garments[garment]}
          </g>
        </g>
      ))}
    </>
  );
}

function Shelves({ x, y, width }: { x: number; y: number; width: number }) {
  const colors = [cloths.blue, cloths.amber, cloths.white, cloths.green, cloths.violet, cloths.white];
  const perShelf = Math.floor(width / 50);
  return (
    <>
      {[0, 1].map((shelf) => (
        <g key={shelf}>
          {Array.from({ length: perShelf }, (_, i) => (
            <g
              key={i}
              transform={`translate(${x + i * 50} ${y + shelf * 48 - 17})`}
              className={colors[(i + shelf * 2) % colors.length]}
              strokeWidth="1.5"
            >
              {garments.folded}
            </g>
          ))}
          <path d={`M${x - 4} ${y + shelf * 48 + 39}h${width + 8}`} className="stroke-foreground stroke-3" />
        </g>
      ))}
    </>
  );
}

// The black water tank found on most roofs.
function Tank({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M6 0v-18M54 0v-18M6 0l48-18M54 0 6-18" className="stroke-input stroke-3" />
      <path d="M2-18v-40q0-10 12-12l4-6h24l4 6q12 2 12 12v40Z" className="fill-foreground" />
      <path d="M2-32h56M2-46h56" className="stroke-muted-foreground stroke-2" />
    </g>
  );
}

function HouseWindow({ x, y, curtain = 'fill-accent' }: { x: number; y: number; curtain?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="56" height="62" className={curtain} />
      <path d="M0 0h18q0 40-18 50ZM56 0H38q0 40 18 50Z" className="fill-card" />
      <path d="M0 16h56M0 31h56M0 46h56M28 0v62" className="stroke-input stroke-2" />
      <rect width="56" height="62" className="fill-none stroke-foreground stroke-4" />
      <path d="M-5 64h66" className="stroke-foreground stroke-5" />
    </g>
  );
}

export function Keke() {
  return (
    <g>
      <path d="M8 48 14 12h16v34Z" className="fill-accent stroke-foreground stroke-3" strokeLinejoin="round" />
      <path d="M66 12v34M128 12v40" className="stroke-foreground stroke-4" />
      <path d="M8 12Q12 0 26 0h92q14 0 16 14H8Z" className="fill-foreground" />
      <path d="M0 78q0-32 18-34h24v20h24V44h60q12 0 12 12v28H0Z" className="fill-requested-cloth" />
      <path d="M66 58h72v8H66Z" className="fill-primary" />
      <circle cx="8" cy="60" r="5" className="fill-card stroke-foreground stroke-2" />
      {[24, 112].map((x) => (
        <g key={x}>
          <circle cx={x} cy="86" r="17" className="fill-foreground" />
          <circle cx={x} cy="86" r="7" className="fill-border" />
        </g>
      ))}
    </g>
  );
}

// A tied laundry bag, 70 wide and 84 high.
export function LaundryBag() {
  return (
    <g strokeLinejoin="round">
      <path d="M26 22Q2 34 2 60q0 24 33 24t33-24Q68 34 44 22Z" className="fill-card stroke-input stroke-2" />
      <path d="M22 4q6 8 6 16h14q0-8 6-16-7 5-13 0-6 5-13 0Z" className="fill-card stroke-input stroke-2" />
      <path d="M24 21h22" className="stroke-primary stroke-5" strokeLinecap="round" />
      <path d="M24 46q6-6 11 0t11 0M24 58q6-6 11 0t11 0" className="fill-none stroke-primary stroke-3" strokeLinecap="round" />
    </g>
  );
}

function Palm({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} ${GROUND})`}>
      <path d="M-5 0Q4-90-6-170h10Q16-80 8 0Z" className="fill-muted-foreground" />
      <path
        d="M-2-168q-34-30-66 6 34-14 62-2-40 2-46 40 26-28 48-34 0 22 22 40 4-24-12-42 32 2 44 28 4-34-38-40 30-12 52 6-18-40-62-8 10-30 40-34-38-10-44 40Z"
        className="fill-ready-cloth"
      />
    </g>
  );
}

const sign = 'font-heading text-[26px] font-bold';

export function Street({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 1440 560" className={className} aria-hidden>
      <Palm x={596} />
      <Palm x={1086} />

      {/* Ironing shop */}
      <rect x="-20" y="330" width="270" height="190" className="fill-border" />
      <path d="M-20 330h278" className="stroke-foreground stroke-5" />
      <text x="115" y="364" textAnchor="middle" className={`fill-foreground ${sign}`}>
        Ironing
      </text>
      <ShopWindow x={24} y={402} width={132} height={88}>
        <Rail x={24} y={414} width={132} hung={[{ garment: 'shirt', className: cloths.white }, { garment: 'shirt', className: cloths.blue }, { garment: 'kaftan', className: cloths.green }]} />
      </ShopWindow>
      <Door x={172} height={122} />
      <Awning x={10} y={378} width={236} stripes={8} className="fill-muted-foreground" />

      {/* Laundry, with a line on its roof */}
      <rect x="284" y="322" width="280" height="198" className="fill-card" />
      <path d="M276 322h296" className="stroke-foreground stroke-5" />
      <path d="M296 320v-78M552 320v-78" className="stroke-muted-foreground stroke-5" />
      <Line
        from={[296, 246]}
        to={[552, 246]}
        sag={7}
        hung={[
          { garment: 'towel', className: cloths.blue },
          { garment: 'shirt', className: cloths.amber },
          { garment: 'trousers', className: cloths.white },
          { garment: 'dress', className: cloths.violet },
        ]}
      />
      <text x="424" y="357" textAnchor="middle" className={`fill-primary ${sign}`}>
        Laundry
      </text>
      <ShopWindow x={302} y={396} width={166} height={96}>
        <Washer x={308} y={428} />
        <Washer x={360} y={428} />
        <Washer x={412} y={428} />
      </ShopWindow>
      <Door x={488} />
      <Awning x={294} y={372} width={262} stripes={9} />

      {/* Wash and fold, with a flat above */}
      <Tank x={662} y={150} />
      <rect x="640" y="150" width="262" height="370" className="fill-completed-tint" />
      <path d="M632 150h278" className="stroke-foreground stroke-5" />
      <HouseWindow x={668} y={192} />
      <HouseWindow x={818} y={192} curtain="fill-requested-tint" />
      <rect x="744" y="186" width="52" height="102" className="fill-primary-hover" />
      <path d="M632 290h278M640 254h262" className="stroke-foreground stroke-5" />
      <path
        d={Array.from({ length: 18 }, (_, i) => `M${648 + i * 14.6} 254v36`).join('')}
        className="stroke-foreground stroke-2"
      />
      <text x="771" y="330" textAnchor="middle" className={`fill-foreground ${sign}`}>
        Wash and fold
      </text>
      <ShopWindow x={658} y={372} width={150} height={118}>
        <Shelves x={659} y={390} width={148} />
      </ShopWindow>
      <Door x={826} />
      <Awning x={648} y={346} width={246} stripes={9} className="fill-primary-hover" />

      {/* Dry cleaning, the tallest */}
      <Tank x={1330} y={84} />
      <rect x="1142" y="84" width="320" height="436" className="fill-primary" />
      <path d="M1134 84h336" className="stroke-foreground stroke-5" />
      <HouseWindow x={1174} y={122} curtain="fill-requested-tint" />
      <HouseWindow x={1270} y={122} />
      <HouseWindow x={1366} y={122} />
      <path d="M1142 212h320" className="stroke-primary-hover stroke-4" />
      <HouseWindow x={1174} y={236} />
      <HouseWindow x={1270} y={236} curtain="fill-requested-tint" />
      <HouseWindow x={1366} y={236} />
      <text x="1290" y="346" textAnchor="middle" className={`fill-card ${sign}`}>
        Dry cleaning
      </text>
      <ShopWindow x={1238} y={388} width={186} height={104}>
        <Rail
          x={1238}
          y={406}
          width={186}
          hung={[
            { garment: 'dress', className: cloths.amber },
            { garment: 'kaftan', className: cloths.white },
            { garment: 'shirt', className: cloths.violet },
            { garment: 'kaftan', className: cloths.blue },
          ]}
        />
      </ShopWindow>
      <Door x={1160} />
      <Awning x={1150} y={362} width={286} stripes={10} className="fill-foreground" />

      <path d={`M-20 ${GROUND}h1480v60H-20Z`} className="fill-input" />
      <path d={`M-20 ${GROUND}h1480`} className="stroke-foreground stroke-4" />

      <Line
        from={[906, 206]}
        to={[1142, 168]}
        sag={14}
        size={1.12}
        hung={[
          { garment: 'kaftan', className: cloths.green },
          { garment: 'shirt', className: cloths.amber },
          { garment: 'dress', className: cloths.violet },
          { garment: 'trousers', className: cloths.blue },
        ]}
      />
      <g transform={`translate(936 ${GROUND - 92})`}>
        <Keke />
      </g>
    </svg>
  );
}

const fronts = [
  { wall: 'fill-card', awning: 'fill-primary' },
  { wall: 'fill-completed-tint', awning: 'fill-foreground' },
  { wall: 'fill-primary', awning: 'fill-primary-hover' },
];

// A small shopfront for a shop without a photo. The same shop always gets the same one.
export function Shopfront({ id, className }: { id: string; className?: string }) {
  const kind = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % fronts.length;
  const { wall, awning } = fronts[kind]!;
  return (
    <svg viewBox="0 356 360 184" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden>
      <rect y="340" width="360" height="200" className="fill-accent" />
      <rect x="30" y="366" width="300" height="154" className={wall} />
      <ShopWindow x={50} y={396} width={172} height={96}>
        {kind === 0 && [0, 1, 2].map((i) => <Washer key={i} x={58 + i * 54} y={428} />)}
        {kind === 1 && (
          <Rail x={50} y={420} width={172} hung={[{ garment: 'kaftan', className: cloths.blue }, { garment: 'shirt', className: cloths.amber }, { garment: 'dress', className: cloths.violet }]} />
        )}
        {kind === 2 && <Shelves x={62} y={400} width={150} />}
      </ShopWindow>
      <Door x={244} height={122} />
      <Awning x={40} y={378} width={280} stripes={10} className={awning} />
      <path d="M0 520h360v30H0Z" className="fill-input" />
    </svg>
  );
}

// Dropping off: a bag at the shop door.
export function DropOffScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 330 420 210" className={className} aria-hidden>
      <rect x="150" y="344" width="250" height="176" className="fill-primary" />
      <path d="M142 344h266" className="stroke-foreground stroke-5" />
      <ShopWindow x={244} y={396} width={136} height={96}>
        <Washer x={256} y={428} />
        <Washer x={318} y={428} />
      </ShopWindow>
      <Door x={166} />
      <Awning x={158} y={366} width={234} stripes={8} className="fill-primary-hover" />
      <path d="M0 520h420" className="stroke-foreground stroke-4" />
      <g transform="translate(82 436)">
        <LaundryBag />
      </g>
    </svg>
  );
}

// Collection: the bag waits at home and the keke comes to it.
export function CollectScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 330 420 210" className={className} aria-hidden>
      <rect x="20" y="344" width="160" height="176" className="fill-card" />
      <path d="M12 344h176" className="stroke-foreground stroke-5" />
      <HouseWindow x={36} y={384} curtain="fill-requested-tint" />
      <rect x="112" y="390" width="56" height="130" className="fill-primary-hover" />
      <circle cx="122" cy="458" r="4" className="fill-card" />
      <path d="M0 520h420" className="stroke-foreground stroke-4" />
      <g transform="translate(176 436)">
        <LaundryBag />
      </g>
      <g transform="translate(264 417)">
        <Keke />
      </g>
    </svg>
  );
}

// The end of the story: everything clean, dry and folded.
export function FoldedPile({ className }: { className?: string }) {
  const layers = [cloths.white, cloths.violet, cloths.amber, cloths.green, cloths.blue];
  return (
    <svg viewBox="0 0 260 200" className={className} aria-hidden>
      {layers.map((cloth, i) => (
        <g key={i} transform={`translate(${34 + (i % 2) * 7} ${12 + i * 35})`} className={cloth} strokeWidth="2.5" strokeLinejoin="round">
          <path d="M6 0h168q16 1 16 17t-16 17H6Q0 34 1 27l2-5-2-5 2-5-2-5Q0 0 6 0Z" />
          <path d="M3 12h158q8 0 8 5t-8 5H3" className="fill-none" />
        </g>
      ))}
      <path d="M0 189h260" className="stroke-foreground stroke-4" />
    </svg>
  );
}
