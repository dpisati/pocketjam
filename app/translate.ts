const dictionary: Record<string, string> = {
  Afinador: "Tuner",
  Metrônomo: "Metronome",
  "Reiniciar afinação": "Reset tuner",
  "Como afinar": "How to tune",
  Instrumento: "Instrument",
  Violão: "Guitar",
  Padrão: "Standard",
  "Padrão brasileiro": "Brazilian standard",
  "Permita o acesso ao microfone": "Allow microphone access",
  "Tentar novamente": "Try again",

  Aguardando: "Waiting",
  Fechar: "Close",
  "O áudio é processado só neste aparelho.":
    "Audio is processed only on this device.",
  Ferramentas: "Tools",
  "Abra em HTTPS ou localhost para usar o microfone.":
    "Open over HTTPS or localhost to use the microphone.",
  "Toque para liberar o áudio.": "Tap to enable audio.",
  "Microfone desconectado. Tente novamente.":
    "Microphone disconnected. Try again.",
  "Permita o microfone nas configurações do site.":
    "Allow the microphone in site settings.",
  "Microfone indisponível. Confira o dispositivo e tente de novo.":
    "Microphone unavailable. Check your device and try again.",
  Favoritos: "Favorites",
  Histórico: "History",
  Opções: "Options",
  "Armazenamento indisponível. Alterações apenas nesta sessão.":
    "Storage unavailable. Changes apply to this session only.",
  "Não foi possível carregar os estudos.": "Could not load practice history.",
  "Não foi possível iniciar o áudio. Tente novamente.":
    "Could not start audio. Try again.",
  "Definir BPM": "Set BPM",
  "Novo favorito": "New favorite",
  Renomear: "Rename",
  Ritmo: "Rhythm",
  "Excluir registro?": "Delete entry?",
  "Diminuir BPM": "Decrease BPM",
  "Aumentar BPM": "Increase BPM",
  "Toque novamente": "Tap again",
  "Toque no ritmo": "Tap to the beat",
  "Toque na estrela para salvar um ritmo.": "Tap the star to save a rhythm.",
  "Ao parar o metrônomo, seu estudo aparecerá aqui.":
    "When you stop the metronome, your practice will appear here.",
  Excluir: "Delete",
  "Som das batidas": "Click sound",
  Temporizador: "Timer",
  Livre: "Off",
  Favoritar: "Add favorite",
  "Remover favorito": "Remove favorite",
  Parar: "Stop",
  Iniciar: "Start",
  "Som e volume": "Sound and volume",
  "Batidas por compasso": "Beats per bar",
  "Menos batidas": "Fewer beats",
  "Mais batidas": "More beats",
  "Divisão do tempo": "Subdivision",
  "20 a 300 BPM": "20 to 300 BPM",
  Nome: "Name",
  "Nome do estudo": "Practice name",
  Cancelar: "Cancel",
  Salvar: "Save",
  "Uma nota": "One note",
  "Duas iguais": "Two equal",
  Tercina: "Triplet",
  "Quatro iguais": "Four equal",
  Pontuada: "Dotted",
  "Duas curtas": "Two short first",
  "Duas finais": "Two short last",
  Madeira: "Wood",
  Digital: "Digital",
  Sino: "Bell",
  Grave: "Bass",
  Baqueta: "Stick",
  Estalo: "Snap",
  "Toque nos números das batidas para ativar ou silenciar cada tempo. Arraste o BPM ou toque no número central para digitar.":
    "Tap a beat number to mute or enable it. Drag the tempo wheel or tap the middle number to type.",
  "Permita o microfone e toque uma corda solta por vez.":
    "Allow microphone access and play one open string at a time.",
  "A linha central é o alvo. O traçado mostra os últimos 3,2 segundos, com a leitura mais recente no topo. O modo automático escolhe a nota mais próxima. Se a corda estiver muito desafinada, toque na nota ao lado da tarraxa para fixá-la.":
    "The center line is the target. The trace shows the last 3.2 seconds, newest first. Auto chooses the closest string. If a string is far out of tune, tap its note by the tuning peg to lock the target.",
  "Ajuste a tarraxa aos poucos até o marcador ficar no centro. A tolerância é de 5 cents. Use ↺ para reiniciar.":
    "Turn the tuning peg slowly until the marker is centered, within 5 cents. Use ↺ to reset.",
};
export const translator = (en: boolean) => (s: string) =>
  en ? (dictionary[s] ?? s) : s;
