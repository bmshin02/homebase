import { cn } from "@/lib/utils";

/**
 * A barcode-style picture of a box label payload ("HB1:HB-102-03"). Bars are derived from
 * the characters so every box looks different; the demo never scans a real code, so the
 * payload is also printed underneath.
 */
export function Barcode({ value, className }: { value: string; className?: string }) {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  const push = (w: number, gap: number) => {
    bars.push({ x, w });
    x += w + gap;
  };
  push(2, 1);
  push(1, 1); // start guard
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    for (let i = 0; i < 3; i++) push(((code >> (i * 2)) & 3) + 1, ((code >> (i + 3)) & 1) + 1);
  }
  push(1, 1);
  push(2, 0); // end guard
  return (
    <figure className={cn("grid gap-1", className)}>
      <svg viewBox={`0 0 ${x} 40`} preserveAspectRatio="none" className="h-10 w-full" role="img" aria-label={`Barcode ${value}`}>
        {bars.map((bar, i) => (
          <rect key={i} x={bar.x} y={0} width={bar.w} height={40} className="fill-ink" />
        ))}
      </svg>
      <figcaption className="text-center font-mono text-[11px] tracking-wider text-ink">{value}</figcaption>
    </figure>
  );
}
