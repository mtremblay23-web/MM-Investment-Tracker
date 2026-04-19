import type { PushoverConfig } from "../types";

type Props = {
  config: PushoverConfig;
  onChange: (patch: Partial<PushoverConfig>) => void;
  onTestPush: () => void;
  testStatus: string | null;
};

export function NotificationSettings({
  config,
  onChange,
  onTestPush,
  testStatus,
}: Props) {
  return (
    <div>
      <p className="text-sm text-slate-400">
        Get alerts on your iPhone when the rules engine fires. Uses{" "}
        <a
          href="https://pushover.net/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 underline"
        >
          Pushover
        </a>{" "}
        ($5 one-time for the iOS app, 30-day free trial).
      </p>

      <div className="mt-4 flex items-center gap-3">
        <label className="relative inline-flex cursor-pointer items-center">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={config.enabled}
            onChange={(e) => onChange({ enabled: e.target.checked })}
          />
          <div className="h-6 w-11 rounded-full bg-slate-600 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all peer-checked:bg-moss-600 peer-checked:after:translate-x-full" />
        </label>
        <span className="text-sm text-slate-300">
          {config.enabled ? "Notifications ON" : "Notifications OFF"}
        </span>
      </div>

      {config.enabled && (
        <div className="mt-4 space-y-3">
          <label className="block text-xs">
            <span className="text-slate-500">Pushover User Key</span>
            <input
              type="text"
              placeholder="e.g. u1234abc..."
              value={config.userKey}
              onChange={(e) => onChange({ userKey: e.target.value.trim() })}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-ink-950 px-3 py-2 font-mono text-sm text-white placeholder:text-slate-600"
            />
            <span className="mt-1 block text-[11px] text-slate-600">
              Pushover dashboard → Your User Key (top right).
            </span>
          </label>

          <label className="block text-xs">
            <span className="text-slate-500">
              Pushover Application API Token
            </span>
            <input
              type="text"
              placeholder="e.g. a1234xyz..."
              value={config.appToken}
              onChange={(e) => onChange({ appToken: e.target.value.trim() })}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-ink-950 px-3 py-2 font-mono text-sm text-white placeholder:text-slate-600"
            />
            <span className="mt-1 block text-[11px] text-slate-600">
              Create one at{" "}
              <a
                href="https://pushover.net/apps/build"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-400 underline"
              >
                pushover.net/apps/build
              </a>{" "}
              — name it anything (e.g. "Money Mark"). Copy the API Token it
              gives you.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={!config.userKey || !config.appToken}
              onClick={onTestPush}
              className="rounded-lg bg-slate-700 px-4 py-2 text-xs font-medium text-white hover:bg-slate-600 disabled:opacity-40"
            >
              Send test notification
            </button>
            {testStatus && (
              <span
                className={`text-xs ${
                  testStatus.startsWith("OK")
                    ? "text-moss-400"
                    : "text-red-400"
                }`}
              >
                {testStatus}
              </span>
            )}
          </div>
        </div>
      )}
    </div>  );
}
