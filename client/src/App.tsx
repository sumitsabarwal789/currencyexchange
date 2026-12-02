import { MotionConfig } from "motion/react";
import { useRef, useState } from "react";
import { AuthProvider } from "./auth";
import { Account } from "./components/Account";
import { AllCoins } from "./components/AllCoins";
import { CoinDetail } from "./components/CoinDetail";
import { Dashboard } from "./components/Dashboard";
import { Faq } from "./components/Faq";
import { Footer } from "./components/Footer";
import { GetStarted } from "./components/GetStarted";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Markets } from "./components/Markets";
import { OrderTypes } from "./components/OrderTypes";
import { Security } from "./components/Security";
import { CASH } from "./data";
import { MarketsProvider } from "./markets";
import { usePath } from "./router";
import type { Pair } from "./types";

export default function App() {
  const path = usePath();
  // /coins/<CoinGecko id>, e.g. /coins/bitcoin
  const coinId = /^\/coins\/([^/]+)\/?$/.exec(path)?.[1];
  return (
    <AuthProvider>
      <MarketsProvider>
        <MotionConfig reducedMotion="user">
          {path === "/dashboard" ? (
            <Dashboard />
          ) : path === "/coins" ? (
            <AllCoins />
          ) : coinId ? (
            <CoinDetail id={coinId} />
          ) : (
            <Landing />
          )}
        </MotionConfig>
      </MarketsProvider>
    </AuthProvider>
  );
}

function Landing() {
  const [pair, setPair] = useState<Pair>({ from: CASH, to: "BTC" });
  const amountRef = useRef<HTMLInputElement>(null);

  const convertCoin = (symbol: string) => {
    setPair({ from: CASH, to: symbol });
    document.getElementById("convert")?.scrollIntoView({ block: "center" });
    amountRef.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <a className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-white px-4 py-3 text-ink focus:translate-y-0" href="#main">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero pair={pair} onPairChange={setPair} amountRef={amountRef} />
        <Markets onConvert={convertCoin} />
        <OrderTypes />
        <Security />
        <GetStarted />
        <Account />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
