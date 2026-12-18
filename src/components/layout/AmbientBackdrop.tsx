export function AmbientBackdrop({
  variant = 'workspace',
}: {
  variant?: 'workspace' | 'lock';
}) {
  if (variant === 'lock') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full opacity-95 dark:opacity-100"
          style={{
            background:
              'radial-gradient(circle, rgba(96, 165, 250, 0.34) 0%, rgba(96, 165, 250, 0.12) 42%, transparent 72%)',
          }}
        />
        <div
          className="absolute top-[18%] left-1/2 -translate-x-1/2 w-[30rem] h-[30rem] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.18) 0%, rgba(37, 99, 235, 0.08) 44%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(129, 140, 248, 0.26) 0%, rgba(2, 132, 199, 0.12) 44%, transparent 72%)',
          }}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      <div
        className="absolute -top-40 -left-28 w-[34rem] h-[34rem] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(147, 197, 253, 0.24) 0%, rgba(59, 130, 246, 0.1) 42%, transparent 72%)',
        }}
      />
      <div
        className="absolute top-[22%] right-[6%] w-[30rem] h-[30rem] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(191, 219, 254, 0.2) 0%, rgba(14, 165, 233, 0.08) 44%, transparent 72%)',
        }}
      />
      <div
        className="absolute -bottom-40 left-[20%] w-[32rem] h-[32rem] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(199, 210, 254, 0.22) 0%, rgba(79, 70, 229, 0.09) 44%, transparent 72%)',
        }}
      />
    </div>
  );
}
