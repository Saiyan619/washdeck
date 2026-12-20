import type { ReactNode } from 'react';

// Flat drawings in a 48 by 56 box. The hanging ones touch the line at the top.
export const garments = {
  shirt: <path d="M16 6 6 11 2 22l8 3 2-3v26h24V22l2 3 8-3-4-11-10-5c-3 6-13 6-16 0Z" />,
  trousers: <path d="M12 6h24l4 44H28l-4-28-4 28H8Z" />,
  dress: <path d="M14 6h5c1 7 9 7 10 0h5l-2 16 9 28H7l9-28Z" />,
  towel: <path d="M9 6h30v42H9ZM9 37h30M9 42h30" />,
  kaftan: <path d="M16 6 6 10 2 30l8 1 1-9-1 30h28l-1-30 1 9 8-1-4-20-10-4c-3 4-13 4-16 0ZM24 9v15M21 13h6M21 18h6" />,
  duvet: <path d="M5 6h38v36H5ZM18 6v36M31 6v36M5 18h38M5 30h38" />,
  folded: <path d="M8 31h30a4 4 0 0 1 0 8H8ZM6 39h34a4 4 0 0 1 0 8H6ZM8 47h32a4 4 0 0 1 0 8H8Z" />,
} satisfies Record<string, ReactNode>;

export type Garment = keyof typeof garments;

// The two pegs that hold a garment on the line.
export const pegs = <path d="M15 -3v12M33 -3v12" className="stroke-foreground stroke-3" />;
