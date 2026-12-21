import { LegalPage } from "@/components/LegalPage";

export default function PrivacyScreen() {
  return (
    <LegalPage
      title="Privacidade"
      sections={[
        { heading: "Os seus ficheiros", text: "Os seus ficheiros pessoais não são usados para segmentação publicitária. Só acedemos ao que autorizar no seu dispositivo." },
        { heading: "Controlo", text: "Pode retirar permissões, desligar a sincronização e terminar ligações a outros dispositivos em qualquer momento." },
        { heading: "Segurança", text: "A ligação entre os seus dispositivos e os nossos serviços será protegida por criptografia." },
        { heading: "Contacto", text: "Para questões sobre privacidade, contacte a SUWISH. Os dados de contacto serão adicionados na versão final." },
      ]}
    />
  );
}
