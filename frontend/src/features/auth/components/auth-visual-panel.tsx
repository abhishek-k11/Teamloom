import { BrandMark } from '@/components/brand-mark';
import { IconCheckSquare, IconFolder, IconUsers } from '@/components/icons';

type AuthVisualPanelProps = {
  title: React.ReactNode;
  description: string;
};

const CELL = 36;
const THREAD = 27;
const GAP = CELL - THREAD;
const COLUMNS = 16;
const ROWS = 8;
/** The single warm thread that runs through the cloth. */
const ACCENT_ROW = 2;

/** Plain weave: each thread passes over one, then under the next. */
function Weave({ className }: { className: string }) {
  const columns = Array.from({ length: COLUMNS }, (_, c) => c);
  const rows = Array.from({ length: ROWS }, (_, r) => r);

  return (
    <svg
      className={className}
      viewBox={`0 0 ${COLUMNS * CELL} ${ROWS * CELL}`}
      preserveAspectRatio="xMidYMin slice"
      aria-hidden
    >
      {columns.map((c) => (
        <rect key={c} x={c * CELL} y={0} width={THREAD} height={ROWS * CELL} className="fill-primary-700" />
      ))}
      {rows.map((r) => (
        <rect
          key={r}
          x={0}
          y={r * CELL + GAP}
          width={COLUMNS * CELL}
          height={THREAD}
          className={r === ACCENT_ROW ? 'fill-thread' : 'fill-primary-600'}
        />
      ))}
      {rows.flatMap((r) =>
        columns
          .filter((c) => (r + c) % 2 === 0)
          .map((c) => (
            <rect
              key={`${r}-${c}`}
              x={c * CELL}
              y={r * CELL}
              width={THREAD}
              height={CELL + GAP}
              className="fill-primary-700"
            />
          )),
      )}
    </svg>
  );
}

export function AuthVisualPanel({ title, description }: AuthVisualPanelProps) {
  return (
    <div className="relative flex h-full min-h-[520px] flex-col overflow-hidden bg-primary-900 lg:min-h-full">
      <Weave className="absolute inset-x-0 bottom-0 h-[33%] w-full" />

      <div className="relative z-10 flex h-full min-h-[520px] flex-col px-8 pb-9 pt-9 sm:px-9 sm:pb-10 sm:pt-10 lg:min-h-[600px] lg:px-10 lg:pb-10 lg:pt-10 xl:px-11 xl:pt-11">
        <header className="flex shrink-0 items-center gap-3">
          <BrandMark className="h-10 w-10" />
          <span className="text-lg font-bold tracking-tight text-white sm:text-xl">Teamloom</span>
        </header>

        <div className="mt-9 flex max-w-88 flex-col sm:mt-10 lg:mt-11 lg:max-w-96">
          <h2 className="text-[1.75rem] font-bold leading-[1.18] tracking-tight text-white sm:text-4xl xl:text-[2.35rem] xl:leading-[1.12]">
            {title}
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/70 lg:text-base">{description}</p>

          <div className="mt-6 flex flex-wrap gap-2 sm:mt-7">
            <div className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5">
              <IconFolder className="h-3.5 w-3.5 text-white/75" />
              <span className="text-[13px] font-medium text-white/85">Projects</span>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5">
              <IconCheckSquare className="h-3.5 w-3.5 text-white/75" />
              <span className="text-[13px] font-medium text-white/85">Tasks</span>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5">
              <IconUsers className="h-3.5 w-3.5 text-white/75" />
              <span className="text-[13px] font-medium text-white/85">Teams</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
