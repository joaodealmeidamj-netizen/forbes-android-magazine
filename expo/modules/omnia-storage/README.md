# omnia-storage

Módulo nativo (Kotlin) que dá ao Starbook acesso ao armazenamento real do Android.

Funções: listar unidades e pastas, ler pastas, observar alterações, criar pastas, mudar o nome, copiar, mover,
eliminar (com atualização da Galeria), ver propriedades, abrir ficheiros e partilhar (através de um FileProvider próprio).
A raiz de cada unidade nunca se elimina nem se move.

- Android 11+: permissão "Acesso a todos os ficheiros" (`MANAGE_EXTERNAL_STORAGE`), concedida pelo utilizador nas definições.
- Android 10 e anterior: permissões de leitura e escrita de armazenamento.
- Não corre no Expo Go nem no pré-visualizador do Lovable: precisa de uma compilação de desenvolvimento no telefone
  (`npx expo prebuild --platform android` e depois `npx expo run:android`, ou o Android Studio sobre a pasta `android/`).
- Na web, no iPhone e no Expo Go o módulo não existe e o Starbook continua a funcionar como antes.
