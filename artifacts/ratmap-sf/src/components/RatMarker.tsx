interface RatMarkerProps {
  type: "rat" | "rat-king" | "rat-cluster";
  count?: number;
}

function RatSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M19.5 12.5c1.4 0 2.5-1.1 2.5-2.5S20.9 7.5 19.5 7.5c-.9 0-1.7.5-2.1 1.2-1.2-.9-2.7-1.5-4.4-1.6V5.5c0-.8.7-1.5 1.5-1.5h.5V2.5h-.5C13 2.5 11.5 3.8 11.5 5.5v1.6c-1.7.1-3.2.7-4.4 1.6-.4-.7-1.2-1.2-2.1-1.2C3.6 7.5 2.5 8.6 2.5 10s1.1 2.5 2.5 2.5h.1c-.1.5-.1 1-.1 1.5 0 3.9 3.1 7 7 7s7-3.1 7-7c0-.5 0-1-.1-1.5h.6z"
        fill="currentColor"
      />
      <circle cx="9" cy="12.5" r="1" fill="#0a0b0d" />
      <circle cx="15" cy="12.5" r="1" fill="#0a0b0d" />
    </svg>
  );
}

export default function RatMarker({ type, count }: RatMarkerProps) {
  if (type === "rat-king") {
    return (
      <div
        className="relative flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
        data-testid="marker-rat-king"
      >
        <div className="absolute inset-0 rounded-full bg-purple-500/20 blur-md scale-150" />
        <div className="relative flex flex-col items-center">
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 -mb-1 text-yellow-400 drop-shadow-[0_0_6px_rgba(250,204,21,0.8)]"
            fill="currentColor"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M2.5 8l4 3 5.5-6 5.5 6 4-3-1.5 10h-16L2.5 8z" />
          </svg>
          <RatSvg className="w-12 h-12 text-purple-400 drop-shadow-[0_0_10px_rgba(168,85,247,0.8)]" />
          {count !== undefined && (
            <span className="absolute -bottom-1 px-1.5 py-0.5 rounded-full bg-purple-500 text-white text-[10px] font-bold leading-none shadow-[0_0_8px_rgba(168,85,247,0.9)]">
              {count}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (type === "rat-cluster") {
    return (
      <div
        className="relative flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
        data-testid="marker-rat-cluster"
      >
        <RatSvg className="w-9 h-9 text-purple-300 drop-shadow-[0_0_6px_rgba(168,85,247,0.7)]" />
        {count !== undefined && (
          <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full bg-[#1c1e22] border border-purple-500/60 text-purple-300 text-[10px] font-bold leading-none">
            {count}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="cursor-pointer transition-transform hover:scale-125"
      data-testid="marker-rat"
    >
      <RatSvg className="w-7 h-7 text-purple-300 drop-shadow-[0_0_4px_rgba(168,85,247,0.6)]" />
    </div>
  );
}
