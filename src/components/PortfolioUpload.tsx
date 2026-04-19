import { useRef } from "react";

type Props = {
  onParsed: (text: string) => void;
};

export function PortfolioUpload({ onParsed }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-xl border border-slate-700/80 bg-ink-900/80 p-4">
      <h2 className="font-display text-lg font-semibold text-white">
        1. Upload your portfolio (CSV)
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        Export positions from your broker as CSV. The app reads your
        single-column format: repeating groups of 10 values per stock
        (<span className="text-slate-300">Symbol</span>,{" "}
        Name,{" "}
        <span className="text-slate-300">Quantity</span>,{" "}
        Price,{" "}
        <span className="text-slate-300">Avg Cost</span>,{" "}
        Mkt Value,{" "}
        <span className="text-slate-300">Book Cost</span>,{" "}
        Gain/Loss $, Gain/Loss %, % of Portfolio). Current price comes from
        Finnhub instead of the file. Normal multi-column CSVs work too.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="mt-3 block w-full text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-moss-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-moss-500"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            const text = String(reader.result ?? "");
            onParsed(text);
          };
          reader.readAsText(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
