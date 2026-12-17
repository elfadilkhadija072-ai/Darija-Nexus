import React, { useState } from 'react';
import { X, Send } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';

interface SupportModalProps {
  open: boolean;
  kind?: 'help' | 'missing_problem';
  onClose: () => void;
}

export const SupportModal: React.FC<SupportModalProps> = ({
  open,
  kind = 'help',
  onClose,
}) => {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    setError(null);
    try {
      await apiFetch('/api/support', {
        method: 'POST',
        body: JSON.stringify({ message: message.trim(), kind }),
      });
      setSent(true);
      setMessage('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de l'envoi.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="glass-card w-full max-w-[420px] p-5 relative shadow-xl">
        <button
          type="button"
          onClick={() => {
            setSent(false);
            onClose();
          }}
          aria-label="Fermer"
          className="absolute top-3 right-3 p-1 rounded-full hover:bg-black/10 cursor-pointer focus-visible:ring-2 focus-visible:ring-[#6E0F2E]"
        >
          <X className="w-4 h-4" />
        </button>

        <h3 className="font-serif text-[18px] font-bold text-[#201C38] dark:text-white">
          {kind === 'missing_problem'
            ? 'Signaler un problème manquant'
            : "Besoin d'aide supplémentaire ?"}
        </h3>

        {sent ? (
          <div className="mt-4 text-[13px] text-[#6E0F2E] font-medium">
            Merci ! Votre message a bien été enregistré.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-3 space-y-3">
            {error && (
              <div className="text-[12px] text-[#6E0F2E] bg-[#6E0F2E]/10 px-3 py-1.5 rounded-lg">
                {error}
              </div>
            )}
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Décrivez votre problème..."
              className="w-full bg-white/80 dark:bg-white/10 border border-[#201C38]/15 rounded-lg p-2.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-[#6E0F2E]"
            />
            <button
              type="submit"
              disabled={sending || !message.trim()}
              className="bg-[#6E0F2E] hover:bg-[#560A26] disabled:opacity-60 text-white text-[12.5px] font-medium px-4 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'Envoi...' : 'Envoyer'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
