import { useState } from "react";
import { Segments } from "./Segments";

const orderNames = ["Market", "Limit", "Stop"] as const;
type OrderName = (typeof orderNames)[number];

// Every example uses the same price line. `x` and `y` mark where the order fills or triggers.
const orders: Record<
  OrderName,
  { title: string; text: string; caption: string; x: number; y: number; level: boolean }
> = {
  Market: {
    title: "Trade at the best price available now",
    text: "A market order fills against orders already in the book. It’s the quickest option, but a large order or a fast-moving market can change the price you get.",
    caption: "The dot marks where the order fills, as soon as it’s placed.",
    x: 120,
    y: 100,
    level: false,
  },
  Limit: {
    title: "Set the price you’re willing to take",
    text: "A buy limit order fills at your price or lower. A sell limit fills at your price or higher. If the market doesn’t reach your price, the order won’t fill.",
    caption: "The dashed line is a buy limit. The dot marks where the price reaches it.",
    x: 300,
    y: 180,
    level: true,
  },
  Stop: {
    title: "Choose the price that triggers a sale",
    text: "When the price falls to your stop, a sell stop becomes a market order. It can help limit a loss, but the final price may be lower than your stop.",
    caption: "The dashed line is a sell stop. The dot marks where it triggers.",
    x: 360,
    y: 230,
    level: true,
  },
};

export function OrderTypes() {
  const [selected, setSelected] = useState<OrderName>("Limit");
  const order = orders[selected];

  return (
    <section id="orders" aria-labelledby="orders-title" className="border-y border-line bg-panel py-16 lg:py-24">
      <div className="wrap grid items-center gap-10 md:grid-cols-2 lg:gap-20">
        <div>
          <h2 id="orders-title" className="section-title mb-7">Choose how your order fills</h2>
          <Segments label="Order type" options={orderNames} value={selected} onChange={setSelected} />
          <div aria-live="polite" className="mt-7 max-w-lg md:min-h-52">
            <h3 className="text-xl font-bold">{order.title}</h3>
            <p className="mt-3 text-mist">{order.text}</p>
          </div>
        </div>

        <figure className="rounded-2xl border border-line bg-ink p-4 sm:p-6">
          <svg viewBox="0 0 600 320" className="w-full fill-none" aria-hidden="true">
            <path d="M0 60H600M0 120H600M0 180H600M0 240H600M0 300H600" className="stroke-line" />
            {order.level && (
              <path d={`M0 ${order.y}H600`} className="stroke-flare stroke-3" strokeDasharray="10 8" />
            )}
            <polyline
              points="0,140 60,75 120,100 180,50 240,125 300,180 360,230 420,195 480,262 540,245 600,280"
              className="stroke-azure stroke-[5]"
              strokeLinejoin="round"
            />
            <circle cx={order.x} cy={order.y} r="11" className="fill-flare stroke-ink stroke-4" />
          </svg>
          <figcaption className="mt-4 min-h-12 text-mist">{order.caption}</figcaption>
        </figure>
      </div>
    </section>
  );
}
