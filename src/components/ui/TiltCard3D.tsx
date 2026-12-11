import React from 'react';
import { motion } from 'motion/react';
import { STUDIO_EASE } from './Primitives';

/**
 * A figure or small panel in a grid. Kept under its original name so existing screens need no
 * changes; it no longer tilts. Swiss treatment: no box, a hairline above that turns to the accent
 * colour on hover, so a row of figures reads as one ruled table.
 */
export function TiltCard3D({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay, ease: STUDIO_EASE }}
      className={`group relative h-full border-t border-[#D4D4D8] pt-4 pb-2 dark:border-[#333333] ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -top-px h-[2px] origin-left scale-x-0 bg-blue-700 transition-transform duration-300 ease-out group-hover:scale-x-100 dark:bg-blue-400"
      />
      {children}
    </motion.div>
  );
}
