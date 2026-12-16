"use client";

import { useCallback, useState } from "react";
import { errorText, invalidate, useBusy } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { FormError, Modal } from "./modal";

export type ConfirmOptions = {
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  // Runs when confirmed. On failure the dialog stays open with the API's message.
  action: () => Promise<unknown>;
  success?: string;
};

// const [confirmDialog, confirm] = useConfirm(); ... confirm({...}); render {confirmDialog}
export function useConfirm(): [React.ReactNode, (o: ConfirmOptions) => void] {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useBusy();

  const open = useCallback((o: ConfirmOptions) => {
    setError(null);
    setOpts(o);
  }, []);

  const dialog = opts && (
    <Modal
      title={opts.title}
      busy={busy}
      onClose={() => setOpts(null)}
      onSubmit={() =>
        run(async () => {
          try {
            await opts.action();
            invalidate();
            if (opts.success) toast(opts.success);
            setOpts(null);
          } catch (e) {
            setError(errorText(e));
          }
        })
      }
      footer={
        <>
          <button type="button" className="btn ghost" onClick={() => setOpts(null)} disabled={busy}>
            Болих
          </button>
          <button type="submit" className={`btn ${opts.danger ? "danger-solid" : ""}`} disabled={busy} data-autofocus>
            {busy ? "Түр хүлээнэ үү…" : opts.confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-text">{opts.message}</div>
      <FormError message={error} />
    </Modal>
  );
  return [dialog, open];
}
