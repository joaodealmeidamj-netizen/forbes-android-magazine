import { NumberPage } from "./boas-vindas";

/** The same number page, reached from "Entrar", "Entrar noutra conta" and "Criar conta" once the app is already open. */
export default function NumeroScreen() {
  return <NumberPage canGoBack />;
}
