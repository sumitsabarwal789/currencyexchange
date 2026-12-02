const questions = [
  {
    question: "Are the prices on this page live?",
    answer:
      "Yes. Prices, 24-hour changes and charts come from CoinGecko and refresh about once a minute, so they can lag the market by a minute or two. The rupee rate is worked out from Bitcoin’s price in dollars and rupees.",
  },
  {
    question: "Why might my final price be different?",
    answer:
      "Prices can move between checking a rate and your order filling. Large orders may also fill at several prices. A limit order lets you set the highest price you’ll pay or the lowest you’ll accept.",
  },
  {
    question: "Do I have to buy a whole coin?",
    answer:
      "No. Most cryptocurrencies can be split into small fractions. Enter an amount in the converter to see how much of a coin it would buy at the current rate.",
  },
  {
    question: "Can I reverse a crypto transfer?",
    answer:
      "Usually not. Once a transfer is confirmed on the blockchain, it generally can’t be cancelled. Check both the address and the network before you send.",
  },
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="py-16 lg:py-24">
      <div className="wrap grid items-start gap-8 md:grid-cols-[2fr_3fr] lg:gap-20">
        <h2 id="faq-title" className="section-title">Before you trade</h2>
        <div className="border-t-2 border-azure">
          {questions.map((item) => (
            <details key={item.question} className="border-b border-line">
              <summary className="py-5 text-lg font-semibold hover:text-azure">{item.question}</summary>
              <p className="max-w-2xl pb-6 text-mist">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
