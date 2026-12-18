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
  const strokePrimary = tone === 'light' ? '#F7F5EE' : '#263326';
  const strokeAccent = tone === 'light' ? '#D4DFBE' : '#657342';

  return (
    <span className="inline-flex items-center gap-3 select-none">
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle
          cx="18"
          cy="18"
          r="16.5"
          stroke={strokeAccent}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <path
          d="M18 27V11"
          stroke={strokePrimary}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M18 19C13.8 18.8 11 15.8 11 11.8C14.8 11.8 17.8 14.5 18 19Z"
          stroke={strokeAccent}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M18 16.5C22.2 16.3 25 13.3 25 9.3C21.2 9.3 18.2 12 18 16.5Z"
          stroke={strokePrimary}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M12.5 25.5C14.2 24.4 16 23.9 18 23.9C20 23.9 21.8 24.4 23.5 25.5"
          stroke={strokeAccent}
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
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
