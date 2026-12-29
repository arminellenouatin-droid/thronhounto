"use client";

import React, { useState, useRef } from "react";
import {
  Send,
  Mic,
  Paperclip,
  Phone,
  Video,
  CheckCheck,
  Search,
  Users,
  Play,
  Pause,
  Plus,
  X,
  PhoneOff,
  MicOff,
  CheckCircle2,
} from "lucide-react";

interface Message {
  id: string;
  sender: "me" | "other";
  text?: string;
  imageUrl?: string;
  audioDuration?: string;
  timestamp: string;
  status: "sent" | "delivered" | "read";
}

interface Conversation {
  id: string;
  name: string;
  avatar: string;
  isGroup?: boolean;
  isOnline?: boolean;
  grade?: string;
  lastMessage: string;
  time: string;
  unread: number;
}

export const AtinsaMessenger: React.FC<{ isMemberOfLignee?: boolean }> = ({
  isMemberOfLignee = false,
}) => {
  const [conversations, setConversations] = useState<Conversation[]>([
    {
      id: "c-1",
      name: "Togbé Mintoniu bo tozé",
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80",
      grade: "Togbegan daho",
      isOnline: true,
      lastMessage: "Que la paix d'Alafia repose sur votre maison.",
      time: "10:45",
      unread: 2,
    },
    {
      id: "c-2",
      name: "Assemblée Hounto Mantinkpon ò",
      avatar: "https://images.unsplash.com/photo-1544427920-c49ccfb85579?w=800&auto=format&fit=crop&q=80",
      isGroup: true,
      lastMessage: "Rappel : Réunion de tontine communautaire demain 18h.",
      time: "Hier",
      unread: 1,
    },
    {
      id: "c-3",
      name: "Hounnon Mahugnon DOSSOU",
      avatar: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=400&auto=format&fit=crop&q=80",
      grade: "Hounnon",
      isOnline: false,
      lastMessage: "Bien reçu, je serai présent pour la cérémonie.",
      time: "Lundi",
      unread: 0,
    },
  ]);

  const [messagesByConv, setMessagesByConv] = useState<Record<string, Message[]>>({
    "c-1": [
      {
        id: "m-1",
        sender: "other",
        text: "Bonjour. Avez-vous préparé la liste des aspirants pour la cérémonie d'Atinkindoudou ?",
        timestamp: "10:40",
        status: "read",
      },
      {
        id: "m-2",
        sender: "me",
        text: "Oui Maître Togbé. 14 nouveaux Hounvi sont prêts et ont confirmé leur présence.",
        timestamp: "10:42",
        status: "read",
      },
      {
        id: "m-3",
        sender: "other",
        audioDuration: "0:24",
        timestamp: "10:44",
        status: "read",
      },
      {
        id: "m-4",
        sender: "other",
        text: "Que la paix d'Alafia repose sur votre maison.",
        timestamp: "10:45",
        status: "read",
      },
    ],
    "c-2": [
      {
        id: "m-201",
        sender: "other",
        text: "Bienvenue dans le groupe de coordination du Hounto Mantinkpon ò.",
        timestamp: "Hier, 14:10",
        status: "read",
      },
      {
        id: "m-202",
        sender: "other",
        text: "Rappel : Réunion de tontine communautaire demain 18h.",
        timestamp: "Hier, 18:00",
        status: "read",
      },
    ],
    "c-3": [
      {
        id: "m-301",
        sender: "me",
        text: "Bonjour Hounnon, confirmez-vous votre présence dimanche matin ?",
        timestamp: "Lundi, 09:15",
        status: "read",
      },
      {
        id: "m-302",
        sender: "other",
        text: "Bien reçu, je serai présent pour la cérémonie.",
        timestamp: "Lundi, 09:30",
        status: "read",
      },
    ],
  });

  const [activeConvId, setActiveConvId] = useState<string>("c-1");
  const [searchQuery, setSearchQuery] = useState("");
  const [inputMessage, setInputMessage] = useState("");
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [activeCall, setActiveCall] = useState<{ type: "audio" | "video"; muted: boolean } | null>(null);
  const [showNewConvModal, setShowNewConvModal] = useState(false);
  const [newContactName, setNewContactName] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const activeConv = conversations.find((c) => c.id === activeConvId) || conversations[0];
  const currentMessages = messagesByConv[activeConv.id] || [];

  const handleSelectConv = (convId: string) => {
    setActiveConvId(convId);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unread: 0 } : c))
    );
  };

  const appendMessage = (msg: Message, previewText: string) => {
    setMessagesByConv((prev) => ({
      ...prev,
      [activeConv.id]: [...(prev[activeConv.id] || []), msg],
    }));
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConv.id
          ? { ...c, lastMessage: previewText, time: msg.timestamp, unread: 0 }
          : c
      )
    );
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;
    const nowTime = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    appendMessage(
      {
        id: `m-${Date.now()}`,
        sender: "me",
        text: inputMessage.trim(),
        timestamp: nowTime,
        status: "delivered",
      },
      inputMessage.trim()
    );
    setInputMessage("");
  };

  const handleAttachFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const nowTime = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
        appendMessage(
          {
            id: `m-${Date.now()}`,
            sender: "me",
            imageUrl: reader.result,
            timestamp: nowTime,
            status: "delivered",
          },
          "Photo envoyée"
        );
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleVoiceNote = () => {
    if (!isRecording) {
      setIsRecording(true);
      showToast("Enregistrement vocal démarré — cliquez à nouveau pour envoyer.");
    } else {
      setIsRecording(false);
      const nowTime = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      appendMessage(
        {
          id: `m-${Date.now()}`,
          sender: "me",
          audioDuration: "0:08",
          timestamp: nowTime,
          status: "delivered",
        },
        "Message vocal (0:08)"
      );
      showToast("Message vocal envoyé.");
    }
  };

  const handleCreateConversation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim()) return;
    const newId = `c-${Date.now()}`;
    const newConv: Conversation = {
      id: newId,
      name: newContactName.trim(),
      avatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&auto=format&fit=crop&q=80",
      isOnline: true,
      grade: "Membre Thron",
      lastMessage: "Nouvelle discussion démarrée",
      time: "À l'instant",
      unread: 0,
    };
    setConversations((prev) => [newConv, ...prev]);
    setMessagesByConv((prev) => ({ ...prev, [newId]: [] }));
    setActiveConvId(newId);
    setNewContactName("");
    setShowNewConvModal(false);
  };

  const filteredConversations = conversations.filter((c) => {
    if (c.isGroup && !isMemberOfLignee) return false;
    return c.name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="w-full h-full flex bg-white rounded-2xl overflow-hidden border border-slate-200 font-sans relative">
      {toastMsg && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 bg-[#0A1628] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* LISTE DES CONVERSATIONS */}
      <aside className="w-72 md:w-80 border-r border-slate-200 flex flex-col bg-slate-50 flex-shrink-0">
        <div className="p-3.5 border-b border-slate-200 space-y-2.5 bg-white">
          <div className="flex items-center justify-between">
            <h3 className="font-serif font-bold text-base text-[#0A1628]">Discussions Atinsa</h3>
            <button
              type="button"
              onClick={() => setShowNewConvModal(true)}
              className="p-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              title="Nouvelle discussion"
              aria-label="Nouvelle discussion"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un membre ou groupe..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-100 rounded-full text-xs focus:outline-none focus:bg-white focus:border focus:border-blue-600"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredConversations.map((conv) => {
            const isSelected = conv.id === activeConv.id;
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => handleSelectConv(conv.id)}
                className={`w-full p-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  isSelected ? "bg-blue-50 border-r-2 border-blue-600" : "hover:bg-white"
                }`}
              >
                <div className="relative flex-shrink-0">
                  <img src={conv.avatar} alt={conv.name} className="w-11 h-11 rounded-full object-cover" />
                  {conv.isOnline && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-blue-600 border-2 border-white rounded-full" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-bold text-[#0A1628] truncate flex items-center gap-1">
                      {conv.isGroup && <Users className="w-3 h-3 text-blue-600 flex-shrink-0" />}
                      <span className="truncate">{conv.name}</span>
                    </p>
                    <span className="text-[10px] text-slate-400 flex-shrink-0">{conv.time}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="text-[11px] text-slate-500 truncate">{conv.lastMessage}</p>
                    {conv.unread > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                        {conv.unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* FIL DE DISCUSSION ACTIF */}
      <section className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
        <header className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img src={activeConv.avatar} alt={activeConv.name} className="w-10 h-10 rounded-full object-cover" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0A1628] truncate">{activeConv.name}</p>
              <p className="text-[11px] text-slate-500">
                {activeConv.isOnline ? "En ligne" : activeConv.grade || "Discussion communautaire"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveCall({ type: "audio", muted: false })}
              className="p-2 rounded-full bg-slate-100 hover:bg-blue-50 text-[#0A1628] hover:text-blue-600 cursor-pointer"
              title="Appel vocal"
              aria-label="Appel vocal"
            >
              <Phone className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveCall({ type: "video", muted: false })}
              className="p-2 rounded-full bg-slate-100 hover:bg-blue-50 text-[#0A1628] hover:text-blue-600 cursor-pointer"
              title="Appel vidéo"
              aria-label="Appel vidéo"
            >
              <Video className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {currentMessages.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-10">
              Aucun message dans cette discussion. Écrivez votre premier message ci-dessous.
            </p>
          ) : (
            currentMessages.map((msg) => {
              const isMe = msg.sender === "me";
              return (
                <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1.5 ${
                      isMe
                        ? "bg-blue-600 text-white rounded-br-sm"
                        : "bg-white text-[#090A0F] border border-slate-200 rounded-bl-sm"
                    }`}
                  >
                    {msg.imageUrl && (
                      <img src={msg.imageUrl} alt="Pièce jointe" className="rounded-xl max-h-56 object-cover" />
                    )}
                    {msg.audioDuration && (
                      <div className="flex items-center gap-2.5 py-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPlayingAudioId(playingAudioId === msg.id ? null : msg.id)
                          }
                          className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
                            isMe ? "bg-white/20 text-white" : "bg-blue-600 text-white"
                          }`}
                        >
                          {playingAudioId === msg.id ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          )}
                        </button>
                        <span className="font-mono text-[11px]">
                          {playingAudioId === msg.id ? "Lecture..." : `Note vocale • ${msg.audioDuration}`}
                        </span>
                      </div>
                    )}
                    {msg.text && <p className="leading-relaxed">{msg.text}</p>}
                    <div
                      className={`flex items-center justify-end gap-1 text-[10px] ${
                        isMe ? "text-blue-100" : "text-slate-400"
                      }`}
                    >
                      <span>{msg.timestamp}</span>
                      {isMe && <CheckCheck className="w-3 h-3" />}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAttachFile} className="hidden" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 rounded-full text-slate-500 hover:bg-slate-100 hover:text-blue-600 cursor-pointer"
            title="Envoyer une photo"
            aria-label="Envoyer une photo"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleVoiceNote}
            className={`p-2 rounded-full cursor-pointer ${
              isRecording ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-100 hover:text-blue-600"
            }`}
            title={isRecording ? "Envoyer le message vocal" : "Enregistrer un vocal"}
            aria-label="Message vocal"
          >
            <Mic className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder="Écrire un message..."
            className="flex-1 px-4 py-2 rounded-full bg-slate-100 text-xs text-[#090A0F] focus:outline-none focus:bg-white focus:border focus:border-blue-600"
          />
          <button
            type="submit"
            disabled={!inputMessage.trim()}
            className="p-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 cursor-pointer"
            aria-label="Envoyer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>

      {/* OVERLAY APPEL VOCAL / VIDÉO */}
      {activeCall && (
        <div className="absolute inset-0 z-50 bg-[#0A1628]/95 text-white flex flex-col items-center justify-center p-6 space-y-5">
          <img src={activeConv.avatar} alt="" className="w-24 h-24 rounded-full object-cover border-4 border-blue-500" />
          <div className="text-center">
            <p className="font-serif font-bold text-xl">{activeConv.name}</p>
            <p className="text-xs text-blue-300 mt-1">
              {activeCall.type === "video" ? "Appel vidéo sécurisé Atinsa…" : "Appel vocal sécurisé Atinsa…"}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveCall({ ...activeCall, muted: !activeCall.muted })}
              className="p-3.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
              aria-label="Couper le micro"
            >
              {activeCall.muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveCall(null)}
              className="p-3.5 rounded-full bg-blue-600 hover:bg-blue-700 cursor-pointer"
              aria-label="Raccrocher"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* MODALE NOUVELLE DISCUSSION */}
      {showNewConvModal && (
        <div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleCreateConversation} className="bg-white rounded-2xl p-5 max-w-sm w-full border border-slate-200 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-serif font-bold text-sm text-[#0A1628]">Nouvelle discussion</h4>
              <button type="button" onClick={() => setShowNewConvModal(false)} className="p-1 text-slate-400 cursor-pointer" aria-label="Fermer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={newContactName}
              onChange={(e) => setNewContactName(e.target.value)}
              placeholder="Nom du membre ou du temple..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              required
            />
            <button type="submit" className="w-full py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
              Démarrer la discussion
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
