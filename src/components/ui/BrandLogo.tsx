import type { FC } from 'react';

interface BrandLogoProps {
  tone?: 'dark' | 'light';
  showTagline?: boolean;
}

export const BrandLogo: FC<BrandLogoProps> = ({
  tone = 'dark',
  showTagline = false,
}) => {
  const textColor = tone === 'light' ? 'text-[#F7F5EE]' : 'text-[#263326]';
  const subTextColor =
    tone === 'light' ? 'text-[#F7F5EE]/75' : 'text-[#657342]';

  return (
    <span className="inline-flex items-center gap-3 select-none">
      <img src="/thaniye-light-green.png" alt="" className="h-11 w-11 shrink-0 object-contain" />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-2xl font-semibold tracking-tight ${textColor}`}
        >
          Thaniye
        </span>
        {showTagline && (
          <span
            className={`mt-0.5 text-[10px] font-medium tracking-wide ${subTextColor}`}
          >
            You don't have to face it alone.
          </span>
        )}
      </span>
    </span>
  );
};


