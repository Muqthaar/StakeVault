"use client";

import { investAction, sellAction } from "@/actions/invest";
import { Button } from "@/components/ui/Button";
import { formatInr } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfettiBurst } from "@/components/motion";

export function InvestPanel({
  projectId,
  title,
  unitValuePaise,
  availableUnits,
  balancePaise,
  heldUnits = 0,
  compact,
}: {
  projectId: string;
  title: string;
  unitValuePaise: number;
  availableUnits: number;
  balancePaise: number;
  heldUnits?: number;
  compact?: boolean;
}) {
  const [units, setUnits] = useState(1);
  const [supportType, setSupportType] = useState<"MONEY" | "TIME">("MONEY");
  const [timeHours, setTimeHours] = useState(3);
  const [confirming, setConfirming] = useState(false);
  const [riskAcknowledged, setRiskAcknowledged] = useState(false);
  const [riskRequired, setRiskRequired] = useState(false);
  const [success, setSuccess] = useState(false);
  const [mode, setMode] = useState<"BUY" | "SELL">("BUY");
  const [pending, start] = useTransition();
  const router = useRouter();

  const total = units * unitValuePaise;
  const insufficient = total > balancePaise;
  const tradeLimit = mode === "SELL" ? heldUnits : availableUnits;
  const note = useMemo(
    () => `${units} × ${formatInr(unitValuePaise)} = ${formatInr(total)}`,
    [units, unitValuePaise, total],
  );

  if (success) {
    return (
      <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <ConfettiBurst />
        <p className="font-medium text-emerald-800">
          Investment added to your portfolio.
        </p>
        <p className="text-sm text-emerald-800">{note} in {title}.</p>
        <Button href="/portfolio">My Portfolio</Button>
        <Button href={`/portfolio/pledges?projectId=${encodeURIComponent(projectId)}`} variant="secondary">Set a recurring pledge</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!compact && (
        <p className="text-sm text-muted">
          Current unit value {formatInr(unitValuePaise)}. Virtual balance{" "}
          {formatInr(balancePaise)}.
        </p>
      )}
      <div>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setMode("BUY"); setConfirming(false); }} className={`rounded-xl border px-3 py-2 text-sm font-semibold ${mode === "BUY" ? "border-primary bg-primary-light text-primary" : "border-line text-muted"}`}>Buy</button>
          <button type="button" onClick={() => { setMode("SELL"); setSupportType("MONEY"); setConfirming(false); }} className={`rounded-xl border px-3 py-2 text-sm font-semibold ${mode === "SELL" ? "border-primary bg-primary-light text-primary" : "border-line text-muted"}`}>Sell</button>
        </div>
        {mode === "BUY" ? <p className="text-sm font-medium">Support type</p> : null}
      </div>
      {mode === "BUY" ? (
      <div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSupportType("MONEY")}
            className={`rounded-xl border px-3 py-2 text-sm ${supportType === "MONEY" ? "border-blue-600 bg-blue-50 text-blue-700" : "border-line bg-white text-foreground"}`}
          >
            Money
          </button>
          <button
            type="button"
            onClick={() => setSupportType("TIME")}
            className={`rounded-xl border px-3 py-2 text-sm ${supportType === "TIME" ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-line bg-white text-foreground"}`}
          >
            Time
          </button>
        </div>
      </div>
      ) : null}
      {mode === "SELL" ? (
        <>
          <label className="block text-sm font-medium">
            Units to sell
            <input
              type="number"
              min={1}
              max={tradeLimit}
              value={units}
              onChange={(event) => {
                const value = Number(event.target.value);
                setUnits(Number.isInteger(value) ? Math.min(Math.max(1, value), tradeLimit || 1) : 1);
              }}
              className="mt-1 w-full rounded-xl border border-line px-3 py-2"
            />
          </label>
          <p className="text-xs text-muted">Sells at the current virtual unit value. Units bought in the last 24 hours cannot be sold.</p>
        </>
      ) : supportType === "MONEY" ? (
        <>
          <label className="block text-sm font-medium">
            Project units
            <input
              type="number"
              min={1}
              max={tradeLimit}
              value={units}
              onChange={(e) => {
                const value = Number(e.target.value);
                setUnits(Number.isInteger(value) ? Math.min(Math.max(1, value), tradeLimit || 1) : 1);
              }}
              className="mt-1 w-full rounded-xl border border-line px-3 py-2"
            />
          </label>
          <p className="text-sm">
            Live total: <strong>{note}</strong>
          </p>
          {insufficient && (
            <p className="text-sm text-rose-700">
              You do not have enough virtual balance for this investment.
            </p>
          )}
        </>
      ) : (
        <label className="block text-sm font-medium">
          Time contribution (hours)
          <input
            type="number"
            min={1}
            value={timeHours}
            onChange={(e) => setTimeHours(Math.max(1, Number(e.target.value))) }
            className="mt-1 w-full rounded-xl border border-line px-3 py-2"
          />
        </label>
      )}
      {confirming ? (
        <div role="dialog" aria-modal="true" aria-labelledby="trade-confirm-title" className="space-y-3 rounded-xl border border-line bg-surface-raised p-3 text-sm">
          <h3 id="trade-confirm-title" className="font-semibold">Confirm {mode === "SELL" ? "virtual sale" : supportType === "MONEY" ? "virtual purchase" : "time contribution"}</h3>
          <p>
            {mode === "SELL" ? "Sell" : "Confirm"} in <strong>{title}</strong>.
          </p>
          {mode === "SELL" ? (
            <ul className="space-y-1 text-muted">
              <li>Units sold: {units}</li>
              <li>Current unit value: {formatInr(unitValuePaise)}</li>
              <li>Virtual wallet credit: {formatInr(total)}</li>
            </ul>
          ) : supportType === "MONEY" ? (
            <ul className="space-y-1 text-muted">
              <li>Units: {units}</li>
              <li>Unit price: {formatInr(unitValuePaise)}</li>
              <li>Total: {formatInr(total)}</li>
            </ul>
          ) : (
            <ul className="space-y-1 text-muted">
              <li>Hours offered: {timeHours}</li>
              <li>Support type: time / mentorship</li>
            </ul>
          )}
          <p className="text-xs">Simulated values only. Not real investments.</p>
          {mode === "BUY" && riskRequired ? (
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={riskAcknowledged} onChange={(event) => setRiskAcknowledged(event.target.checked)} className="mt-1 accent-primary" />
              <span>I understand project values are simulated and can change; this is not financial advice.</span>
            </label>
          ) : null}
          <div className="flex gap-2">
            <Button
              disabled={pending || (mode === "SELL" && (heldUnits < 1 || units > heldUnits)) || (mode === "BUY" && supportType === "MONEY" && (insufficient || units > availableUnits)) || (mode === "BUY" && riskRequired && !riskAcknowledged)}
              onClick={() =>
                start(async () => {
                  const res = mode === "SELL"
                    ? await sellAction(projectId, units)
                    : await investAction(projectId, supportType === "MONEY" ? units : 0, supportType, supportType === "TIME" ? timeHours : 0);
                  if (res.error) {
                    toast.error(res.error);
                    return;
                  }
                  if (mode === "BUY" && supportType === "MONEY" && riskRequired) {
                    window.localStorage.setItem("sv_risk_acknowledged", "true");
                  }
                  toast.success(
                    mode === "SELL"
                      ? "Virtual sale completed."
                      : supportType === "MONEY"
                      ? "Investment added to your portfolio."
                      : "Time contribution recorded.",
                  );
                  if (mode === "BUY" && supportType === "MONEY") setSuccess(true);
                  else setConfirming(false);
                  router.refresh();
                })
              }
            >
              {pending ? "Working…" : "Confirm"}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button
          className="w-full"
          disabled={mode === "SELL" ? heldUnits < 1 : supportType === "MONEY" ? insufficient || availableUnits < 1 : false}
          onClick={() => {
            if (mode === "BUY" && supportType === "MONEY") {
              const acknowledged = window.localStorage.getItem("sv_risk_acknowledged") === "true";
              setRiskRequired(!acknowledged);
              setRiskAcknowledged(acknowledged);
            }
            setConfirming(true);
          }}
        >
          {mode === "SELL" ? "Sell Virtually" : supportType === "MONEY" ? "Invest Virtually" : "Offer Time Support"}
        </Button>
      )}
    </div>
  );
}
