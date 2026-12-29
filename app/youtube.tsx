import "./backing.css";
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
const refs = [
  [
    "SD99Ej7-rL4",
    60,
    "Guitare Improvisation",
    "Samba Playback (60 bpm) : Surdo + Pandeiro + Tamborim (clave 2)",
  ],
  [
    "nc0Ui6xHPC4",
    70,
    "Guitare Improvisation",
    "Samba Playback (70 bpm) : Surdo + Pandeiro + Tamborim (clave 2)",
  ],
  [
    "xQOCfau91xM",
    80,
    "Guitare Improvisation",
    "Samba Playback (80 bpm) : Surdo + Pandeiro + Tamborim (clave 2)",
  ],
  [
    "_WjpYxwz2fI",
    90,
    "Guitare Improvisation",
    "Samba Playback (90 bpm) : Surdo + Pandeiro + Tamborim (clave 1)",
  ],
  [
    "Aa3qtJE2wIo",
    100,
    "Guitare Improvisation",
    "Samba Playback (100 bpm) : Surdo + Pandeiro + Tamborim (clave 1)",
  ],
  [
    "d0idv9u2nNc",
    110,
    "Guitare Improvisation",
    "Samba Playback (110 bpm) : Surdo + Pandeiro + Tamborim (clave 3)",
  ],
  [
    "O15P0lAYKWY",
    78,
    "Alceu Maia",
    "Batucada base só tantan e pandeiro em 78 bpm (samba lento), pra tocar com cavaco, banjo, violão etc.",
  ],
  [
    "fbqJ00sDX3s",
    90,
    "Canal do Naldo",
    "BATUCADA LOOP ACOMPANHAMENTO SAMBA (90 BPM ) PERCUSSÃO",
  ],
  [
    "YSM2twcyUsE",
    100,
    "andycavaco",
    "(BATUCADA) Base de SAMBA 100 BPM - DOWNLOAD free",
  ],
  [
    "8ayz-7Z64-w",
    100,
    "Léo do Cavaco",
    "BATUCADA PARA ACOMPANHAMENTO - Pagode e Samba | 100 BPM(Cavaco, Banjo e Violão)",
  ],
] as const;
const link = (id: string) => "https://www.youtube.com/watch?v=" + id;
export default function Youtube({ en }: { en: boolean }) {
  const [online, network] = useState(false);
  useEffect(() => {
    function update() {
      network(navigator.onLine);
    }
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <div className="videos">
      <p>
        {!online
          ? en
            ? "Offline. Connect to watch."
            : "Sem conexão. Conecte-se para assistir."
          : en
            ? "Internet required. References open on YouTube."
            : "É preciso internet. As referências abrem no YouTube."}
      </p>
      {refs.map(([id, bpm, artist, title]) => (
        <a key={id} target="_blank" rel="noopener noreferrer" href={link(id)}>
          <b>
            {bpm} BPM · {artist}
            <ExternalLink size={16} />
          </b>
          {title}
        </a>
      ))}
    </div>
  );
}
