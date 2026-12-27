import { LegalPage } from "@/components/LegalPage";

export default function PolicyScreen() {
  return (
    <LegalPage
      title="Política de Utilização"
      sections={[
        { heading: "Sobre o Starbook", text: "O Starbook é uma aplicação da SUWISH para guardar, organizar e aceder aos seus conteúdos digitais num só lugar." },
        { heading: "Utilização", text: "Ao usar o Starbook, compromete-se a utilizá-la de forma legal e a não guardar ou partilhar conteúdos que violem direitos de terceiros." },
        { heading: "A sua conta", text: "É responsável por manter a sua palavra-passe em segurança e pelos dispositivos que autoriza a aceder à sua conta." },
        { heading: "Alterações", text: "Esta política pode ser atualizada. Quando isso acontecer, será informado na aplicação." },
      ]}
    />
  );
}
