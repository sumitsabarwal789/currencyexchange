import type { RefObject } from "react";
import { BackgroundBeams } from "@/components/ui/background-beams";
import { Button } from "@/components/ui/moving-border";
import { getStartedHref } from "@/data";
import type { Pair } from "@/types";
import { Converter } from "./Converter";

interface Props {
  pair: Pair;
  onPairChange: (pair: Pair) => void;
  amountRef: RefObject<HTMLInputElement>;
}

export function Hero({ pair, onPairChange, amountRef }: Props) {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <BackgroundBeams />
      <div className="wrap relative grid gap-x-16 gap-y-8 pt-28 pb-16 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-x-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:pt-32 lg:pb-24">
        <h1 className="display text-[clamp(2.25rem,0.6rem+6vw,5.5rem)] md:col-span-2">
          Move when <br className="hidden sm:block" />
          the market moves
        </h1>
        <div className="max-w-lg">
          <p className="text-lg text-mist lg:text-xl">
            Velox is a crypto exchange built for quick, clear decisions. Pick a pair, check the
            rate and see what you’ll get.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
            <Button
              as="a"
              href={getStartedHref}
              borderRadius="0.75rem"
              containerClassName="block h-14 w-44 p-[2px]"
              borderClassName="h-24 w-24 opacity-100"
              className="border-line bg-panel text-base font-bold transition-colors hover:bg-line"
            >
              Get started
            </Button>
            <a
              href="#markets"
              className="inline-flex min-h-11 items-center font-semibold underline decoration-azure decoration-2 underline-offset-8 hover:text-azure"
            >
              View markets
            </a>
          </div>
        </div>
        <Converter pair={pair} onPairChange={onPairChange} amountRef={amountRef} />
      </div>
    </section>
  );
}
