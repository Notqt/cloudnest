import React from 'react';
import type { PinStyle } from '../types';

export const PinDecoration: React.FC<{ styleId: PinStyle }> = ({ styleId }) => {
  switch (styleId) {
    case 'brass-pin':
      return (
        <div className="pointer-events-none mx-auto -mt-4 mb-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#8E6528] bg-[#C89D54] shadow-md">
          <div className="h-2 w-2 rounded-full bg-[#F9E6B8]" />
        </div>
      );
    case 'burgundy-wax':
      return (
        <div className="pointer-events-none mx-auto -mt-4 mb-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#430D1B] bg-[#6B1D2F] text-[10px] font-bold text-[#E7BE78] shadow-md">
          ♥
        </div>
      );
    case 'satin-bow':
      return (
        <div className="pointer-events-none mx-auto -mt-3.5 mb-1 flex items-center justify-center gap-0.5">
          <span className="h-3.5 w-4 rounded-full border border-[#5D1323] bg-[#9E324B] -rotate-12 shadow-sm" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#B54B63] shadow-sm" />
          <span className="h-3.5 w-4 rounded-full border border-[#5D1323] bg-[#9E324B] rotate-12 shadow-sm" />
        </div>
      );
    case 'washi-floral':
      return (
        <div className="pointer-events-none mx-auto -mt-3.5 mb-1.5 h-4 w-20 -rotate-2 rounded-sm border border-[#B54B63]/35 bg-[#F2CBD2]/90 shadow-xs" />
      );
    case 'washi-gingham':
      return (
        <div className="gingham-pattern pointer-events-none mx-auto -mt-3.5 mb-1.5 h-4 w-20 rotate-1 rounded-sm border border-[#6B1D2F]/25 bg-[#F8E9EC]/95 shadow-xs" />
      );
    case 'gold-clip':
      return (
        <div className="pointer-events-none mx-auto -mt-4 mb-1 h-6 w-3 rounded-full border-2 border-[#B58947] bg-transparent shadow-xs" />
      );
  }
};
