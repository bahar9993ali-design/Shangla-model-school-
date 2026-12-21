interface SchoolLogoProps {
  size?: number;
  className?: string;
}

export function SchoolLogo({ size = 44, className = '' }: SchoolLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Shangla Model High School Crest"
      role="img"
    >
      {/* Outer emerald shield */}
      <path
        d="M32 4L56 12V30C56 44.5 45.2 54.6 32 60C18.8 54.6 8 44.5 8 30V12L32 4Z"
        fill="#155E4B"
      />
      {/* Inner gold trim */}
      <path
        d="M32 8L52 14.7V29.6C52 41.9 43 50.6 32 55.4C21 50.6 12 41.9 12 29.6V14.7L32 8Z"
        stroke="#D4B26A"
        strokeWidth="1.8"
        fill="#0F4738"
      />
      {/* Shangla mountain peaks */}
      <path
        d="M17 31L26 19L32 27L38 18L47 31"
        stroke="#E9F2EE"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23 23L26 19L29 23M35 22L38 18L41 22"
        stroke="#D4B26A"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Open book */}
      <path
        d="M20 35.5C24.5 34.2 28.5 35.2 32 37.8C35.5 35.2 39.5 34.2 44 35.5V45.5C39.5 44.2 35.5 45.2 32 47.5C28.5 45.2 24.5 44.2 20 45.5V35.5Z"
        fill="#FFFFFF"
        fillOpacity="0.96"
        stroke="#D4B26A"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M32 37.8V47.5"
        stroke="#155E4B"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Subtle crest star above mountain */}
      <circle cx="32" cy="14" r="1.8" fill="#D4B26A" />
    </svg>
  );
}
