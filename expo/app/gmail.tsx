import { CloudPage } from "@/components/CloudPage";
import { glyph } from "@/lib/folders";

// Interface only: the Gmail connection does not exist yet, so nothing is listed.
export default function GmailScreen() {
  return (
    <CloudPage
      title="Gmail guardados"
      text="Só o que guardares do Gmail fica aqui."
      icon={glyph("envelope", "mail")}
      emptyTitle="Nada guardado do Gmail"
      emptyText="Os ficheiros e as mensagens que guardares do Gmail aparecem nesta pasta."
    />
  );
}
