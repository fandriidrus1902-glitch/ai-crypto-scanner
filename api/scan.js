export default async function handler(req, res) {
  try {
    const base = "https://fapi.binance.com";
    const info = await fetch(`${base}/fapi/v1/exchangeInfo`);
    const market = await info.json();

if (!info.ok || !Array.isArray(market.symbols)) {
  throw new Error(
    market.msg || "Binance tidak mengirim daftar pasangan Futures"
  );
}

const symbols = market.symbols.filter(
      s => s.status === "TRADING" &&
           s.contractType === "PERPETUAL" &&
           s.quoteAsset === "USDT"
    );

    const results = [];

    for (const item of symbols) {
      try {
        const symbol = item.symbol;

        const [oneHour, fourHour] = await Promise.all([
          fetch(`${base}/fapi/v1/klines?symbol=${symbol}&interval=1h&limit=100`),
          fetch(`${base}/fapi/v1/klines?symbol=${symbol}&interval=4h&limit=100`)
        ]);

        if (!oneHour.ok || !fourHour.ok) continue;

        const h1 = await oneHour.json();
        const h4 = await fourHour.json();

        const closes = h1.slice(0, -1).map(c => Number(c[4]));
        const closes4 = h4.slice(0, -1).map(c => Number(c[4]));

        if (closes.length < 50 || closes4.length < 50) continue;

        const ema = (data, period) => {
          const k = 2 / (period + 1);
          let value = data.slice(0, period).reduce((a, b) => a + b, 0) / period;
          for (let i = period; i < data.length; i++) {
            value = data[i] * k + value * (1 - k);
          }
          return value;
        };

        const rsi = data => {
          let gain = 0, loss = 0;
          for (let i = data.length - 15; i < data.length; i++) {
            const diff = data[i] - data[i - 1];
            if (diff > 0) gain += diff;
            else loss -= diff;
          }
          if (loss === 0) return 100;
          return 100 - 100 / (1 + gain / loss);
        };

        const price = closes[closes.length - 1];
        const fast = ema(closes, 20);
        const slow = ema(closes, 50);
        const trend4h = ema(closes4, 20) > ema(closes4, 50) ? "BUY" : "SELL";
        const strength = rsi(closes);

        let signal = "WAIT";

        if (fast > slow && trend4h === "BUY" && strength > 50 && strength < 70) {
          signal = "BUY";
        }

        if (fast < slow && trend4h === "SELL" && strength < 50 && strength > 30) {
          signal = "SELL";
        }

        if (signal !== "WAIT") {
          results.push({
            symbol,
            signal,
            price,
            rsi: Number(strength.toFixed(2)),
            ema20: Number(fast.toFixed(6)),
            ema50: Number(slow.toFixed(6))
          });
        }
      } catch (e) {
        continue;
      }
    }

    return res.status(200).json({
      ok: true,
      timeframe: "1H",
      confirmation: "4H",
      totalPairs: symbols.length,
      signals: results
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: error.message
    });
  }
}
