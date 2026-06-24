import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renderiza texto Markdown com estilo do tema (classe `.md` em index.css). */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="md text-sm text-gray-200">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
