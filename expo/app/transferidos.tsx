import { CloudPage } from "@/components/CloudPage";
import { glyph } from "@/lib/folders";

// Interface only: nothing has reached a server yet, so nothing is listed.
export default function TransferredScreen() {
  return (
    <CloudPage
      title="Ficheiros transferidos"
      text="Os ficheiros que passaste do telefone para a nuvem."
      icon={glyph("icloud.and.arrow.up", "cloud_upload")}
      emptyTitle="Nada transferido"
      emptyText="Quando enviares ficheiros do telefone para a nuvem, ficam listados aqui."
    />
  );
}
