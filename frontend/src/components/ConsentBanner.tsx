import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useStore } from "../store";
import { Button } from "./ui";

/**
 * Aviso de privacidade/consentimento exibido até o usuário aceitar.
 * Inclui um campo opcional de API key (quando o servidor exige auth).
 */
export function ConsentBanner() {
  const consent = useStore((s) => s.consent);
  const setConsent = useStore((s) => s.setConsent);
  const apiKey = useStore((s) => s.apiKey);
  const setApiKey = useStore((s) => s.setApiKey);
  const [keyDraft, setKeyDraft] = useState(apiKey ?? "");

  if (consent) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-amber-900 bg-amber-950/70 px-5 py-2 text-sm text-amber-100">
      <ShieldCheck size={16} className="shrink-0" />
      <span className="flex-1">
        Esta sessão captura e transcreve áudio da reunião. Garanta o consentimento
        dos participantes antes de iniciar a captura.
      </span>
      <input
        type="password"
        value={keyDraft}
        onChange={(e) => setKeyDraft(e.target.value)}
        placeholder="API key (se exigida)"
        aria-label="API key"
        className="w-40 rounded bg-black/30 px-2 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
      />
      <Button
        variant="success"
        onClick={() => {
          setApiKey(keyDraft.trim() || null);
          setConsent(true);
        }}
      >
        Entendi e concordo
      </Button>
    </div>
  );
}
