import { getUpgradeAuthority } from "@argus/core";
import {
  getActiveRules,
  getCallRatePerHour,
  getInstructionErrorRates,
  getProgram,
  markRuleFired,
  recordAlertEvent,
  updateUpgradeAuthority,
  type AlertRule,
} from "@argus/db";
import { loadConfig } from "../config.js";
import { sendDiscord } from "./discord.js";

const WINDOW_MINUTES = 5; // PRD §14: fixed 5-minute rolling window
const MIN_CALLS = 20; // PRD §6.1: error-rate alerts need >= 20 calls in window
const COOLDOWN_MINUTES = Number(process.env.ALERT_COOLDOWN_MINUTES ?? 10);
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

interface Breach {
  message: string;
  value: number | null;
  link: string;
}

/** Evaluate every active rule once. Returns the number of alerts delivered. */
export async function evaluateRules(rpcUrl: string): Promise<number> {
  const rules = await getActiveRules();
  let fired = 0;

  for (const rule of rules) {
    if (inCooldown(rule)) continue;
    const breach = await evaluateRule(rule, rpcUrl);
    if (!breach) continue;

    const content = `${breach.message}\n${breach.link}`;
    const delivery = await sendDiscord(rule.discordWebhookUrl, content);
    await recordAlertEvent({
      ruleId: rule.id,
      programId: rule.programId,
      type: rule.type,
      message: breach.message,
      value: breach.value,
      delivered: delivery.ok,
      httpStatus: delivery.status,
    });
    if (delivery.ok) {
      await markRuleFired(rule.id);
      fired++;
      console.log(`[alerts] fired ${rule.type} for ${rule.programId}: ${breach.message}`);
    } else {
      console.warn(`[alerts] delivery failed (${delivery.status}): ${delivery.error ?? ""}`);
    }
  }
  return fired;
}

function inCooldown(rule: AlertRule): boolean {
  if (!rule.lastFiredAt) return false;
  const elapsedMs = Date.now() - rule.lastFiredAt.getTime();
  return elapsedMs < COOLDOWN_MINUTES * 60_000;
}

async function evaluateRule(rule: AlertRule, rpcUrl: string): Promise<Breach | null> {
  switch (rule.type) {
    case "error_rate":
      return evaluateErrorRate(rule);
    case "volume_spike":
      return evaluateVolumeSpike(rule);
    case "new_authority":
      return evaluateNewAuthority(rule, rpcUrl);
  }
}

async function evaluateErrorRate(rule: AlertRule): Promise<Breach | null> {
  const threshold = rule.threshold ?? 0;
  const stats = await getInstructionErrorRates(rule.programId, WINDOW_MINUTES);
  const candidates = stats
    .filter((s) => (rule.instructionName ? s.instructionName === rule.instructionName : true))
    .filter((s) => s.total >= MIN_CALLS && s.errorRate > threshold)
    .sort((a, b) => b.errorRate - a.errorRate);

  const worst = candidates[0];
  if (!worst) return null;
  return {
    message: `⚠️ [${worst.instructionName}] error rate ${worst.errorRate.toFixed(
      1,
    )}% — threshold ${threshold}% (${worst.failed}/${worst.total} in ${WINDOW_MINUTES}m)`,
    value: worst.errorRate,
    link: ixLink(rule.programId, worst.instructionName),
  };
}

async function evaluateVolumeSpike(rule: AlertRule): Promise<Breach | null> {
  const threshold = rule.threshold ?? 0;
  const callsPerHour = await getCallRatePerHour(rule.programId, WINDOW_MINUTES);
  if (callsPerHour <= threshold) return null;
  return {
    message: `📈 volume spike — ${Math.round(callsPerHour)} calls/hr (extrapolated from ${WINDOW_MINUTES}m) — threshold ${threshold}/hr`,
    value: callsPerHour,
    link: programLink(rule.programId),
  };
}

async function evaluateNewAuthority(rule: AlertRule, rpcUrl: string): Promise<Breach | null> {
  const program = await getProgram(rule.programId);
  if (!program) return null;
  const info = await getUpgradeAuthority(rpcUrl, rule.programId);
  // Only alert on a genuine change against a known prior value.
  if (program.upgradeAuthority === null || info.upgradeAuthority === program.upgradeAuthority) {
    // Keep stored value fresh (first observation or unchanged).
    if (program.upgradeAuthority === null && info.upgradeAuthority !== null) {
      await updateUpgradeAuthority(rule.programId, info.upgradeAuthority);
    }
    return null;
  }
  const previous = program.upgradeAuthority;
  await updateUpgradeAuthority(rule.programId, info.upgradeAuthority);
  return {
    message: `🔑 upgrade authority changed — was ${short(previous)}, now ${short(
      info.upgradeAuthority,
    )}`,
    value: null,
    link: programLink(rule.programId),
  };
}

function ixLink(programId: string, instruction: string): string {
  return `${APP_URL}/p/${programId}/ix/${encodeURIComponent(instruction)}`;
}
function programLink(programId: string): string {
  return `${APP_URL}/p/${programId}`;
}
function short(addr: string | null): string {
  if (!addr) return "none (immutable)";
  return `${addr.slice(0, 4)}…${addr.slice(-4)}`;
}

/** 60-second cron loop (PRD §8 Alert Engine). */
export async function runAlertEngine(): Promise<void> {
  const cfg = loadConfig();
  console.log(`[alerts] engine started, evaluating every 60s (window=${WINDOW_MINUTES}m)`);
  const loop = async () => {
    try {
      const n = await evaluateRules(cfg.rpcUrl);
      if (n > 0) console.log(`[alerts] delivered ${n} alert(s)`);
    } catch (err) {
      console.error("[alerts] evaluation error:", err);
    }
  };
  await loop();
  setInterval(() => void loop(), 60_000);
}

if (process.argv[1]?.endsWith("engine.ts") || process.argv[1]?.endsWith("engine.js")) {
  void runAlertEngine();
}
