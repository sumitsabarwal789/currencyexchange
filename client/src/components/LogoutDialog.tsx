import { useEffect, useRef, useState } from "react";

interface Props {
  open: boolean;
  email?: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

/** Asks before logging out. Uses the native <dialog>, so focus stays inside it and Esc cancels. */
export function LogoutDialog({ open, email, onCancel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const confirm = async () => {
    setPending(true);
    setError(null);
    try {
      await onConfirm();
    } catch {
      setError("Couldn't log you out. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="logout-title"
      aria-describedby="logout-text"
      // Esc or the browser closing the dialog counts as "Cancel".
      onClose={onCancel}
      onClick={(e) => e.target === e.currentTarget && !pending && onCancel()}
      className="m-auto w-[min(100%-2rem,26rem)] rounded-2xl border border-line bg-panel p-0 text-white backdrop:bg-ink/75 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 sm:p-8">
        <h2 id="logout-title" className="text-2xl font-bold">Log out of Velox?</h2>
        <p id="logout-text" className="mt-3 text-mist">
          {email ? (
            <>
              You’ll be logged out of <strong className="break-all text-white">{email}</strong> on this device.
            </>
          ) : (
            "You’ll be logged out on this device."
          )}{" "}
          To log back in, you’ll need your password and a new code from your email.
        </p>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-flare/60 bg-flare/10 px-4 py-3 text-flare">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {/* Cancel gets focus first, so pressing Enter by accident doesn't log you out. */}
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            disabled={pending}
            className="min-h-12 rounded-xl border border-line px-6 font-bold hover:bg-line"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={pending}
            className="min-h-12 rounded-xl bg-flare px-6 font-bold text-ink transition-colors hover:bg-white disabled:opacity-70"
          >
            {pending ? "Logging out…" : "Log out"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
