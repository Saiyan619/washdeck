import { useState, type ReactNode } from 'react';
import { statusLabels, type OrderStatus } from '@/lib/order';

type Stage = {
  status: OrderStatus;
  label: string;
  // Used once the order has reached this stage.
  cloth: string;
  text: string;
  // How far the line sags here, in pixels. The folded pile sits on the ground instead.
  drop?: number;
  shape: ReactNode;
};

// Each order stage is a garment on the line. The last one has been taken down and folded.
const stages: Stage[] = [
  {
    status: 'requested',
    label: 'Requested',
    cloth: 'fill-requested-cloth stroke-requested',
    text: 'text-requested',
    drop: 8,
    shape: <path d="M16 6 6 11 2 22l8 3 2-3v26h24V22l2 3 8-3-4-11-10-5c-3 6-13 6-16 0Z" />,
  },
  {
    status: 'accepted',
    label: 'Accepted',
    cloth: 'fill-accepted-cloth stroke-accepted',
    text: 'text-accepted',
    drop: 15,
    shape: <path d="M12 6h24l4 44H28l-4-28-4 28H8Z" />,
  },
  {
    status: 'in_progress',
    label: 'In progress',
    cloth: 'fill-in-progress-cloth stroke-in-progress',
    text: 'text-in-progress',
    drop: 15,
    shape: <path d="M14 6h5c1 7 9 7 10 0h5l-2 16 9 28H7l9-28Z" />,
  },
  {
    status: 'ready',
    label: 'Ready',
    cloth: 'fill-ready-cloth stroke-ready',
    text: 'text-ready',
    drop: 8,
    shape: <path d="M9 6h30v42H9ZM9 37h30M9 42h30" />,
  },
];

const folded: Stage = {
  status: 'completed',
  label: 'Completed',
  cloth: 'fill-completed-cloth stroke-completed',
  text: 'text-completed',
  shape: <path d="M8 31h30a4 4 0 0 1 0 8H8ZM6 39h34a4 4 0 0 1 0 8H6ZM8 47h32a4 4 0 0 1 0 8H8Z" />,
};

const allStages = [...stages, folded];

export function WashingLine({ status }: { status: OrderStatus }) {
  // Only a change that arrives while the page is open makes a garment swing.
  const [firstStatus] = useState(status);
  const stopped = status === 'rejected' || status === 'cancelled';
  // A stopped order shows only its request, then what happened.
  const shown = stopped ? stages.slice(0, 1) : allStages;
  const current = shown.findIndex((stage) => stage.status === status);

  return (
    <ol className="relative grid grid-cols-5 rounded-xl border bg-card px-2 py-6 sm:px-6" aria-label="Order progress">
      {/* The line between its two posts, behind the first four garments. */}
      <li className="absolute inset-x-2 top-6 sm:inset-x-6" aria-hidden>
        <div className="h-24 w-4/5 sm:h-28 border-x-2 border-input">
          <svg viewBox="0 0 100 18" preserveAspectRatio="none" className="h-[18px] w-full overflow-visible">
            <path d="M0 1Q50 33 100 1" vectorEffect="non-scaling-stroke" className="fill-none stroke-input stroke-2" />
          </svg>
        </div>
      </li>
      {shown.map((stage, index) => {
        const reached = stopped || index <= current;
        const isCurrent = index === current;
        return (
          <li
            key={stage.status}
            aria-current={isCurrent ? 'step' : undefined}
            className="relative flex flex-col items-center gap-3 text-center text-xs sm:text-sm"
          >
            <div className={`flex h-24 sm:h-28 ${stage === folded ? 'items-end' : 'items-start'}`}>
              <svg
                viewBox="0 0 48 56"
                style={{ marginTop: stage.drop }}
                className={`w-12 origin-top sm:w-16 overflow-visible ${isCurrent && status !== firstStatus ? 'motion-safe:animate-swing' : ''}`}
                aria-hidden
              >
                <g className={reached ? stage.cloth : 'fill-card stroke-input'} strokeWidth="1.5" strokeLinejoin="round">
                  {stage.shape}
                </g>
                {stage !== folded && <path d="M15 -3v12M33 -3v12" className="stroke-foreground stroke-3" />}
              </svg>
            </div>
            <span className={isCurrent ? `font-semibold ${stage.text}` : 'text-muted-foreground'}>
              {stage.label}
              {reached && !isCurrent && <span className="sr-only">, done</span>}
            </span>
          </li>
        );
      })}
      {stopped && (
        <li
          aria-current="step"
          className="relative col-span-4 self-center justify-self-center rounded-md bg-stopped-tint px-3 py-1 font-medium text-stopped sm:mr-[25%]"
        >
          {statusLabels[status]}
        </li>
      )}
    </ol>
  );
}
