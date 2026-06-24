import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "../store";
import type { Mode } from "../types";
import { Button, Modal, cx } from "./ui";

const MODE_IDS: Mode[] = ["silent", "copilot", "participant", "auto"];

export function ModeSelector({ send }: { send: (m: Record<string, unknown>) => void }) {
  const { t } = useTranslation();
  const mode = useStore((s) => s.mode);
  const [confirmAuto, setConfirmAuto] = useState(false);

  const setMode = (id: Mode) => send({ command: "set_mode", mode: id });

  return (
    <div role="group" aria-label="mode" className="flex flex-wrap gap-2">
      {MODE_IDS.map((id) => (
        <button
          key={id}
          title={t(`mode.${id}Hint`)}
          aria-pressed={mode === id}
          onClick={() => (id === "auto" && mode !== "auto" ? setConfirmAuto(true) : setMode(id))}
          className={cx(
            "rounded-lg border px-3 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
            mode === id
              ? "border-brand bg-brand/15 text-brand-fg"
              : "border-border text-gray-200 hover:border-gray-500"
          )}
        >
          {t(`mode.${id}`)}
        </button>
      ))}

      {confirmAuto && (
        <Modal
          title={t("mode.confirmTitle")}
          onClose={() => setConfirmAuto(false)}
          footer={
            <div className="flex justify-end gap-2">
              <Button onClick={() => setConfirmAuto(false)}>{t("common.cancel")}</Button>
              <Button
                variant="primary"
                onClick={() => {
                  setMode("auto");
                  setConfirmAuto(false);
                }}
              >
                {t("mode.confirmOk")}
              </Button>
            </div>
          }
        >
          <p className="text-sm text-gray-300">{t("mode.confirmBody")}</p>
        </Modal>
      )}
    </div>
  );
}
